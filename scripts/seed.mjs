import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { hashPassword } from "better-auth/crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line.trim());
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
    }
  } catch {}
}

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL before seeding.");

const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@sabbathvoice.local").trim().toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Password123!";
const listenerEmail = "listener@sabbathvoice.local";
const listenerPassword = "Password123!";

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10_000 });
const client = await pool.connect();

const now = new Date();
const uid = () => randomUUID();

function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }

function getStorageConfig() {
  const provider = (process.env.STORAGE_PROVIDER || "auto").trim().toLowerCase();
  const r2 = {
    endpoint: process.env.R2_ENDPOINT,
    bucket: process.env.R2_BUCKET_NAME,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    region: process.env.R2_REGION || "auto",
  };
  if (provider === "local") return { mode: "local" };
  if (r2.endpoint && r2.bucket && r2.accessKeyId && r2.secretAccessKey) return { mode: "r2", ...r2 };
  if (process.env.AWS_S3_BUCKET && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    return { mode: "r2", endpoint: process.env.AWS_ENDPOINT_URL_S3, bucket: process.env.AWS_S3_BUCKET, accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY, region: process.env.AWS_REGION || "auto", forcePathStyle: true };
  }
  return { mode: "local" };
}

const storage = getStorageConfig();
const s3 = storage.mode === "r2"
  ? new S3Client({ region: storage.region, endpoint: storage.endpoint, credentials: { accessKeyId: storage.accessKeyId, secretAccessKey: storage.secretAccessKey }, forcePathStyle: Boolean(storage.forcePathStyle) })
  : null;

function findFfmpeg() {
  const candidates = ["ffmpeg", "C:/Users/sauny/AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe"]; 
  for (const c of candidates) {
    try { execFileSync(c, ["-version"], { stdio: "ignore" }); return c; } catch {}
  }
  return null;
}
const ffmpeg = findFfmpeg();

async function ensureAudioAsset({ key, fileName, title, durationSeconds = 75 }) {
  const existing = await client.query("SELECT id FROM media_assets WHERE storage_key=$1 LIMIT 1", [key]);
  if (existing.rows[0]) return existing.rows[0].id;

  const localTmp = path.join(process.cwd(), ".next", "seed-audio");
  mkdirSync(localTmp, { recursive: true });
  const localFile = path.join(localTmp, fileName);
  if (!existsSync(localFile)) {
    if (ffmpeg) {
      // Gentle spoken-placeholder bed: low sine + soft noise, short and small.
      execFileSync(ffmpeg, [
        "-y", "-f", "lavfi", "-i", `sine=frequency=220:duration=${durationSeconds}`,
        "-f", "lavfi", "-i", `sine=frequency=329.63:duration=${durationSeconds}`,
        "-filter_complex", "[0:a]volume=0.08[a0];[1:a]volume=0.05[a1];[a0][a1]amix=inputs=2,afade=t=in:ss=0:d=2,afade=t=out:st=" + (durationSeconds - 3) + ":d=3[a]",
        "-map", "[a]", "-c:a", "libmp3lame", "-b:a", "96k", localFile,
      ], { stdio: "ignore" });
    } else {
      // Minimal silent placeholder WAV-like bytes would be invalid; skip audio generation.
      writeFileSync(localFile, Buffer.alloc(0));
    }
  }
  const bytes = readFileSync(localFile);

  if (storage.mode === "r2" && s3 && bytes.length > 0) {
    await s3.send(new PutObjectCommand({ Bucket: storage.bucket, Key: key, Body: bytes, ContentType: "audio/mpeg", CacheControl: "public, max-age=31536000, immutable" }));
  } else {
    const dest = path.join(process.cwd(), "public", "uploads", key);
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, bytes);
  }

  const id = uid();
  await client.query(
    `INSERT INTO media_assets (id, storage_provider, storage_key, bucket, file_name, mime_type, size_bytes, kind, status, uploaded_by, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'audio','ready',$8,$9,$9)`,
    [id, storage.mode === "r2" ? "r2" : "local", storage.mode === "r2" ? key : `/uploads/${key}`, storage.bucket || "local", fileName, "audio/mpeg", bytes.length, null, now]
  );
  return id;
}

async function ensureImageAsset(key, fileName) {
  const existing = await client.query("SELECT id FROM media_assets WHERE storage_key=$1 LIMIT 1", [key]);
  if (existing.rows[0]) return existing.rows[0].id;
  // key is like /images/cover-bible-study.jpg (bundled public file)
  const local = path.join(process.cwd(), "public", key.replace(/^\//, ""));
  const size = existsSync(local) ? readFileSync(local).length : 0;
  const id = uid();
  await client.query(
    `INSERT INTO media_assets (id, storage_provider, storage_key, bucket, file_name, mime_type, size_bytes, kind, status, uploaded_by, created_at, updated_at)
     VALUES ($1,'local',$2,$3,$4,$5,$6,'image','ready',NULL,$7,$7)`,
    [id, key, "local", fileName, key.endsWith(".png") ? "image/png" : "image/jpeg", size, now]
  );
  return id;
}

async function upsertUser(name, email, password, role, extra = {}) {
  const passwordHash = await hashPassword(password);
  const existing = await client.query("SELECT id FROM users WHERE email=$1 LIMIT 1", [email]);
  const userId = existing.rows[0]?.id ?? uid();
  const isPresenter = Boolean(extra.isPresenter);
  const username = extra.username ?? null;
  if (existing.rows[0]) {
    await client.query(
      "UPDATE users SET name=$2, role=$3, is_suspended=false, email_verified=true, is_presenter=$4, username=COALESCE($5, username), church_affiliation=COALESCE($6, church_affiliation), country=COALESCE($7, country), location=COALESCE($8, location), updated_at=$9 WHERE id=$1",
      [userId, name, role, isPresenter, username, extra.churchAffiliation ?? null, extra.country ?? null, extra.location ?? null, now]
    );
  } else {
    await client.query(
      "INSERT INTO users (id,name,email,email_verified,role,is_suspended,is_presenter,username,church_affiliation,country,location,created_at,updated_at) VALUES ($1,$2,$3,true,$4,false,$5,$6,$7,$8,$9,$10,$10)",
      [userId, name, email, role, isPresenter, username, extra.churchAffiliation || "", extra.country || "", extra.location || "", now]
    );
  }
  const acct = await client.query("SELECT id FROM accounts WHERE user_id=$1 AND provider_id='credential' LIMIT 1", [userId]);
  if (acct.rows[0]) {
    await client.query("UPDATE accounts SET account_id=$2,password=$3,updated_at=$4 WHERE id=$1", [acct.rows[0].id, userId, passwordHash, now]);
  } else {
    await client.query("INSERT INTO accounts (id,account_id,provider_id,user_id,password,created_at,updated_at) VALUES ($1,$2,'credential',$3,$4,$5,$5)", [uid(), userId, userId, passwordHash, now]);
  }
  return userId;
}

async function upsertBySlug(table, slugValue, columns, values, updateCols) {
  const cols = ["slug", ...columns];
  const vals = [slugValue, ...values];
  const params = vals.map((_, i) => `$${i + 1}`);
  const updates = updateCols.map((c) => `${c}=EXCLUDED.${c}`).join(", ");
  const q = `INSERT INTO ${table} (${cols.join(",")}) VALUES (${params.join(",")}) ON CONFLICT (slug) DO UPDATE SET ${updates} RETURNING id`;
  const res = await client.query(q, vals);
  return res.rows[0].id;
}

try {
  await client.query("BEGIN");

  const adminId = await upsertUser("Blessed Saunyama", adminEmail, adminPassword, "super_admin", { username: "blessed.saunyama", churchAffiliation: "Nezvimbo SDA Church", country: "Zimbabwe", location: "Harare" });
  const listenerId = await upsertUser("Rudo Moyo", listenerEmail, listenerPassword, "user", { username: "rudo.moyo", churchAffiliation: "Harare Central SDA Church", country: "Zimbabwe", location: "Harare" });
  const presenterUserEmail = "presenter@sabbathvoice.local";
  const presenterUserId = await upsertUser("Pastor Tafadzwa Moyo", presenterUserEmail, "Password123!", "user", { isPresenter: true, username: "tafadzwa.moyo", churchAffiliation: "Harare Central SDA Church", country: "Zimbabwe", location: "Harare" });

  const coverIds = {
    bible: await ensureImageAsset("/images/cover-bible-study.jpg", "cover-bible-study.jpg"),
    worship: await ensureImageAsset("/images/cover-worship.jpg", "cover-worship.jpg"),
    pulpit: await ensureImageAsset("/images/cover-pulpit.jpg", "cover-pulpit.jpg"),
    sunset: await ensureImageAsset("/images/cover-sabbath-sunset.jpg", "cover-sabbath-sunset.jpg"),
    baptism: await ensureImageAsset("/images/cover-baptism.jpg", "cover-baptism.jpg"),
    sabbath: await ensureImageAsset("/images/cover-adventist-sabbath.jpg", "cover-adventist-sabbath.jpg"),
    falls: await ensureImageAsset("/images/cover-victoria-falls.jpg", "cover-victoria-falls.jpg"),
    pen: await ensureImageAsset("/images/cover-bible-pen.jpg", "cover-bible-pen.jpg"),
  };

  const churchesData = [
    ["Harare Central SDA Church", "A vibrant city congregation in the heart of Harare, committed to Bible teaching, worship and community mission.", "Central Harare", "Harare", "Zimbabwe", "Seventh-day Adventist", null],
    ["Bulawayo North SDA Church", "Serving families in Bulawayo with Sabbath worship, youth ministry and evangelism.", "North End", "Bulawayo", "Zimbabwe", "Seventh-day Adventist", null],
    ["Mutare City SDA Church", "A welcoming mountain-city church proclaiming the everlasting gospel in Manicaland.", "City Centre", "Mutare", "Zimbabwe", "Seventh-day Adventist", null],
    ["Masvingo Central SDA Church", "A growing congregation focused on discipleship, family life and Sabbath School.", "Central", "Masvingo", "Zimbabwe", "Seventh-day Adventist", null],
  ];

  const churchIds = {};
  for (const [name, description, location, city, country, denomination, website] of churchesData) {
    const s = slug(name);
    churchIds[s] = await upsertBySlug("churches", s,
      ["name","description","location","city","country","denomination","website","logo_asset_id","created_by","updated_at"],
      [name, description, location, city, country, denomination, website, null, adminId, now],
      ["name","description","location","city","country","denomination","website","updated_at"]
    );
  }

  const presentersData = [
    ["Pastor Tafadzwa Moyo", "Senior Pastor", "Pastor Tafadzwa Moyo serves in Harare and is known for practical, Christ-centred preaching that calls families back to the Word.", "harare-central-sda-church", presenterUserId],
    ["Evangelist Rumbidzai Ncube", "Evangelist", "Evangelist Rumbidzai Ncube leads revival meetings across Zimbabwe, calling hearts to repentance, hope and Sabbath rest in Jesus.", "bulawayo-north-sda-church", null],
    ["Elder Simbarashe Dube", "Bible Teacher", "Elder Simbarashe Dube teaches Sabbath School and prophecy seminars with a deep love for Scripture and the Zimbabwean church.", "mutare-city-sda-church", null],
    ["Pastor Nomusa Khumalo", "Youth Pastor", "Pastor Nomusa Khumalo ministers to young people with messages of identity, purity and mission in Christ.", "bulawayo-north-sda-church", null],
    ["Dr. Farai Chikowore", "Lay Preacher & Teacher", "Dr. Farai Chikowore is a lay preacher and health educator who connects biblical faith with everyday Christian living.", "masvingo-central-sda-church", null],
  ];
  const presenterIds = {};
  for (const [name, title, biography, churchSlug, linkedUserId] of presentersData) {
    const s = slug(name);
    presenterIds[s] = await upsertBySlug("presenters", s,
      ["name","title","biography","photo_asset_id","church_id","user_id","updated_at"],
      [name, title, biography, null, churchIds[churchSlug], linkedUserId, now],
      ["name","title","biography","church_id","user_id","updated_at"]
    );
  }

  const categoryData = [
    ["Sabbath Sermon", "Messages preached for Sabbath worship.", 1],
    ["Sabbath School", "Bible study and lesson discussions.", 2],
    ["Revival", "Calls to renewal, repentance and mission.", 3],
    ["Prophecy", "Daniel, Revelation and end-time hope.", 4],
    ["Family & Youth", "Faith for homes, relationships and young people.", 5],
    ["Health & Wholeness", "Biblical principles for whole-person health.", 6],
    ["Music & Worship", "Worship, praise and sacred music moments.", 7],
  ];
  const categoryIds = {};
  for (const [name, description, sortOrder] of categoryData) {
    const s = slug(name);
    categoryIds[s] = await upsertBySlug("categories", s,
      ["name","description","sort_order"],
      [name, description, sortOrder],
      ["name","description","sort_order"]
    );
  }

  const refs = [
    ["Isaiah", 58, 13, 14, "Isaiah 58:13-14"],
    ["Matthew", 24, 14, 14, "Matthew 24:14"],
    ["Revelation", 14, 6, 7, "Revelation 14:6-7"],
    ["Daniel", 2, 44, 44, "Daniel 2:44"],
    ["John", 15, 5, 5, "John 15:5"],
    ["Psalm", 23, 1, 6, "Psalm 23:1-6"],
    ["Romans", 8, 28, 28, "Romans 8:28"],
    ["Joshua", 24, 15, 15, "Joshua 24:15"],
  ];
  const refIds = {};
  for (const [book, chapter, vs, ve, label] of refs) {
    const existing = await client.query("SELECT id FROM bible_references WHERE book=$1 AND chapter=$2 AND verse_start=$3 AND COALESCE(verse_end,-1)=COALESCE($4,-1) LIMIT 1", [book, chapter, vs, ve]);
    if (existing.rows[0]) { refIds[label] = existing.rows[0].id; }
    else { const id = uid(); await client.query("INSERT INTO bible_references (id,book,chapter,verse_start,verse_end,label) VALUES ($1,$2,$3,$4,$5,$6)", [id, book, chapter, vs, ve, label]); refIds[label] = id; }
  }

  const seriesData = [
    ["The Everlasting Gospel", "A clear journey through the three angels' messages and hope in Christ.", "harare-central-sda-church", "bible"],
    ["Rest for the Weary", "Finding Sabbath peace in a restless world.", "mutare-city-sda-church", "sabbath"],
    ["Faith for the Family", "Practical Bible messages for Zimbabwean homes and young people.", "bulawayo-north-sda-church", "worship"],
  ];
  const seriesIds = {};
  for (const [title, description, churchSlug, coverKey] of seriesData) {
    const s = slug(title);
    seriesIds[s] = await upsertBySlug("series", s,
      ["title","description","cover_asset_id","church_id","creator_id","updated_at","created_at"],
      [title, description, coverIds[coverKey], churchIds[churchSlug], adminId, now, now],
      ["title","description","cover_asset_id","church_id","updated_at"]
    );
  }

  const sermonsData = [
    { title: "The Sabbath: A Gift of Rest", slug: "the-sabbath-a-gift-of-rest", presenter: "pastor-tafadzwa-moyo", church: "harare-central-sda-church", series: "rest-for-the-weary", ep: 1, category: "sabbath-sermon", ref: "Isaiah 58:13-14", lang: "en", cover: "sabbath", date: "2026-10-10", duration: 2145, desc: "An uplifting Sabbath message on Isaiah 58, reminding us that the Sabbath is God's gift of rest, joy and renewal for every family.", featured: true },
    { title: "Rugare RwaKristu Mumusha", slug: "rugare-rwakristu-mumusha", presenter: "evangelist-rumbidzai-ncube", church: "bulawayo-north-sda-church", series: "faith-for-the-family", ep: 1, category: "family-youth", ref: "Joshua 24:15", lang: "sn", cover: "worship", date: "2026-10-17", duration: 1860, desc: "Mharidzo yechiShona inokurudzira mhuri kuti dzisarudze kushumira Jehovha, nekuvaka rugare rweimba pana Kristu.", featured: true },
    { title: "The Three Angels' Message for Today", slug: "three-angels-message-for-today", presenter: "pastor-tafadzwa-moyo", church: "harare-central-sda-church", series: "the-everlasting-gospel", ep: 1, category: "prophecy", ref: "Revelation 14:6-7", lang: "en", cover: "bible", date: "2026-10-24", duration: 2520, desc: "A clear and hopeful study of Revelation 14:6-7 and God's end-time message for Zimbabwe and the world.", featured: true },
    { title: "Ukukholwa Lapho Kulobunzima", slug: "ukukholwa-lapho-kulobunzima", presenter: "pastor-nomusa-khumalo", church: "bulawayo-north-sda-church", series: null, ep: null, category: "revival", ref: "Romans 8:28", lang: "nd", cover: "pulpit", date: "2026-11-01", duration: 1680, desc: "Isifundo sesiNdebele esikhuthaza abakholwayo ukuthi bathembe uNkulunkulu lanxa ukuphila kulzima.", featured: false },
    { title: "Abide in the Vine", slug: "abide-in-the-vine", presenter: "elder-simbarashe-dube", church: "mutare-city-sda-church", series: "rest-for-the-weary", ep: 2, category: "sabbath-school", ref: "John 15:5", lang: "en", cover: "pen", date: "2026-11-07", duration: 1980, desc: "A Sabbath School lesson on John 15:5 about remaining connected to Jesus, the true source of fruitfulness.", featured: false },
    { title: "Hope in the Book of Daniel", slug: "hope-in-the-book-of-daniel", presenter: "elder-simbarashe-dube", church: "mutare-city-sda-church", series: "the-everlasting-gospel", ep: 2, category: "prophecy", ref: "Daniel 2:44", lang: "en", cover: "falls", date: "2026-11-14", duration: 2310, desc: "A prophecy study showing how Daniel 2 reveals God's kingdom and gives confidence in uncertain times.", featured: false },
    { title: "Health, Faith and Wholeness", slug: "health-faith-and-wholeness", presenter: "dr-farai-chikowore", church: "masvingo-central-sda-church", series: null, ep: null, category: "health-wholeness", ref: "Psalm 23:1-6", lang: "en", cover: "baptism", date: "2026-11-21", duration: 1740, desc: "A practical message on whole-person health, showing how faith, rest and wise choices honour God.", featured: false },
    { title: "Go Ye Therefore: Mission in Zimbabwe", slug: "go-ye-therefore-mission-in-zimbabwe", presenter: "evangelist-rumbidzai-ncube", church: "bulawayo-north-sda-church", series: "the-everlasting-gospel", ep: 3, category: "revival", ref: "Matthew 24:14", lang: "en", cover: "pulpit", date: "2026-11-28", duration: 2055, desc: "A revival appeal for local mission, encouraging every believer to share the gospel in their community.", featured: true },
  ];

  const sermonIds = {};
  for (const s of sermonsData) {
    const audioId = await ensureAudioAsset({
      key: `seed/audio/${s.slug}.mp3`,
      fileName: `${s.slug}.mp3`,
      title: s.title,
      durationSeconds: Math.min(90, Math.max(45, Math.floor(s.duration / 20))),
    });
    const existing = await client.query("SELECT id FROM sermons WHERE slug=$1 LIMIT 1", [s.slug]);
    const sermonId = existing.rows[0]?.id ?? uid();
    sermonIds[s.slug] = sermonId;
    const values = {
      title: s.title, slug: s.slug, description: s.desc, presenterId: presenterIds[s.presenter], churchId: churchIds[s.church],
      sermonDate: s.date, publishedAt: new Date(s.date + "T08:00:00Z"), language: s.lang, coverAssetId: coverIds[s.cover], audioAssetId: audioId,
      videoAssetId: null, durationSeconds: s.duration, status: "published", allowDownload: true, distributionLicense: "cc_by_nc",
      viewCount: Math.floor(40 + Math.random() * 300), playCount: Math.floor(20 + Math.random() * 220), likeCount: Math.floor(5 + Math.random() * 60), createdBy: adminId,
    };
    if (existing.rows[0]) {
      await client.query(`UPDATE sermons SET title=$2,description=$3,presenter_id=$4,church_id=$5,sermon_date=$6,published_at=$7,language=$8,cover_asset_id=$9,audio_asset_id=$10,duration_seconds=$11,status='published',allow_download=true,distribution_license='cc_by_nc',updated_at=$12 WHERE id=$1`,
        [sermonId, values.title, values.description, values.presenterId, values.churchId, values.sermonDate, values.publishedAt, values.language, values.coverAssetId, values.audioAssetId, values.durationSeconds, now]);
    } else {
      await client.query(`INSERT INTO sermons (id,title,slug,description,presenter_id,church_id,sermon_date,published_at,language,cover_asset_id,audio_asset_id,video_asset_id,duration_seconds,status,allow_download,distribution_license,view_count,play_count,like_count,created_by,created_at,updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'published',true,'cc_by_nc',$14,$15,$16,$17,$18,$18)`,
        [sermonId, values.title, values.slug, values.description, values.presenterId, values.churchId, values.sermonDate, values.publishedAt, values.language, values.coverAssetId, values.audioAssetId, values.videoAssetId, values.durationSeconds, values.viewCount, values.playCount, values.likeCount, values.createdBy, now]);
    }

    await client.query("DELETE FROM sermon_categories WHERE sermon_id=$1", [sermonId]);
    await client.query("INSERT INTO sermon_categories (sermon_id,category_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [sermonId, categoryIds[s.category]]);
    await client.query("DELETE FROM sermon_bible_references WHERE sermon_id=$1", [sermonId]);
    await client.query("INSERT INTO sermon_bible_references (sermon_id,reference_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [sermonId, refIds[s.ref]]);
    await client.query("DELETE FROM series_episodes WHERE sermon_id=$1", [sermonId]);
    if (s.series) {
      await client.query("INSERT INTO series_episodes (series_id,sermon_id,episode_number) VALUES ($1,$2,$3) ON CONFLICT (series_id, sermon_id) DO UPDATE SET episode_number=EXCLUDED.episode_number", [seriesIds[s.series], sermonId, s.ep]);
    }
  }

  // A couple of comments/bookmarks for the demo listener.
  const firstSermon = sermonIds["the-sabbath-a-gift-of-rest"];
  if (firstSermon) {
    await client.query("INSERT INTO bookmarks (user_id,sermon_id,created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [listenerId, firstSermon, now]);
    await client.query("INSERT INTO likes (user_id,sermon_id,created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [listenerId, firstSermon, now]);
    const existingComment = await client.query("SELECT id FROM comments WHERE sermon_id=$1 AND user_id=$2 LIMIT 1", [firstSermon, listenerId]);
    if (!existingComment.rows[0]) {
      await client.query("INSERT INTO comments (id,sermon_id,user_id,parent_id,body,status,created_at,updated_at) VALUES ($1,$2,$3,NULL,$4,'approved',$5,$5)", [uid(), firstSermon, listenerId, "This message was a blessing. Thank you for reminding us of the beauty of Sabbath rest.", now]);
    }
  }

  await client.query("COMMIT");
  console.log("Seed complete.");
  console.log(`Admin: ${adminEmail}`);
  console.log(`Demo listener: ${listenerEmail} / Password123!`);
  console.log(`Churches: ${churchesData.length}, Presenters: ${presentersData.length}, Sermons: ${sermonsData.length}`);
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("Seed failed:", error);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
