const init = require('./firebase-admin-init');
(async function(){
  try{
    const admin = init();
    const storage = admin.storage();
    if (!storage || !storage.getBuckets) {
      console.log('storage.getBuckets not available on this admin.storage() object.');
      return;
    }
    const [buckets] = await storage.getBuckets();
    console.log('BUCKETS_LIST:');
    buckets.forEach(b => console.log('-', b.name));
  }catch(e){
    console.error('ERROR listing buckets:', e && e.message);
    process.exit(1);
  }
})();
