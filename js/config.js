// The one place for addresses. Change them here and nowhere else.
window.SITE = {
  // Our job system. It answers GET {app}/api/web/times and POST {app}/api/web/request.
  app: 'https://barrios-ops-production.up.railway.app',
  // Used when the job system does not answer, so nothing is ever lost.
  form: 'https://formspree.io/f/xvzwpjdz',
  phone: '+14156529745',
  office: 'barriosoffice@gmail.com',
  waitApp: 10000,
  waitForm: 20000,
  waitTimes: 6000,
  maxPhotos: 8,
  maxFiles: 2,
  photoSide: 1600
};
