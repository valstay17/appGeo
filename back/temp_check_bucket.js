const init = require('./firebase-admin-init');
(async function(){
  try{
    const admin = init();
    console.log('APPS_LEN=' + (admin.apps?admin.apps.length:0));
    console.log('PROJECT_ID=' + (admin.app().options.projectId || (admin.app().options.credential && admin.app().options.credential.projectId)));
    const bucket = admin.storage().bucket();
    console.log('BUCKET_NAME=' + (bucket && bucket.name));
    const [exists] = await bucket.exists();
    console.log('BUCKET_EXISTS=' + exists);
  }catch(e){
    console.error('ERROR', e && e.message);
    process.exit(1);
  }
})();
