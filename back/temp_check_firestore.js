const init = require('./firebase-admin-init');
(async function(){
  try{
    const admin = init();
    const db = admin.firestore();
    console.log('Firestore client ready');
    const col = db.collection('healthchecks');
    const docRef = col.doc('check-' + Date.now());
    await docRef.set({ ok: true, ts: admin.firestore.FieldValue.serverTimestamp() });
    console.log('Wrote test doc:', docRef.id);
    const snap = await docRef.get();
    console.log('Read back data:', snap.exists ? snap.data() : 'no doc');
    process.exit(0);
  }catch(e){
    console.error('FIRESTORE_CHECK_ERROR', e && e.message);
    if (e && e.stack) console.error(e.stack);
    process.exit(1);
  }
})();
