const { setGlobalOptions } = require("firebase-functions/v2");
const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const express = require("express");

setGlobalOptions({ maxInstances: 10 });

admin.initializeApp();
const db = admin.firestore();

const app = express();
app.use(express.json());

function generateShortCode() {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

app.post("/shorten", async (req, res) => {
  try {
    const urls = req.body.urls;

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({ error: "Provide url array" });
    }

    const dbMap = new Map();

    for (const url of urls) {
      let code = generateShortCode();
      while (dbMap.has(code)) code = generateShortCode();
      dbMap.set(code, url);
    }

    const mapObject = Object.fromEntries(dbMap);
    const docRef = await db.collection("chatgpt_deeplink").add(mapObject);

    const baseUrl = "https://shortnerurl-5oz2r3w4ya-uc.a.run.app";

    const shortUrls = [...dbMap.keys()].map(
      (code) => `${baseUrl}/${docRef.id}/${code}`,
    );

    return res.json({ docId: docRef.id, shortUrls });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});


app.get("/:docId/:code", async (req, res) => {
  try {
    const { docId, code } = req.params;

    const docSnap = await db.collection("chatgpt_deeplink").doc(docId).get();

    const originalUrl = docSnap.exists ? docSnap.data()[code] : null;

    return res.redirect(302, originalUrl || "https://farefirst.com");
  } catch (e) {
    return res.redirect(302, "https://farefirst.com");
  }
});

exports.shortnerUrl = onRequest(app);