// ============================================================
//  KAFE ADİSYON — AYAR DOSYASI
//  Sadece bu dosyayı düzenlemen yeterli.
//  firebase.apiKey boş kaldığı sürece site DEMO modunda çalışır
//  (veriler sadece o cihazda tutulur).
// ============================================================
window.KAFE_CONFIG = {
  kafeAdi: 'Kafe',

  // Patronun giriş yapacağı Google / e-posta adresi.
  // Bu adresle giren kişi otomatik olarak YÖNETİCİ olur.
  patronEmail: 'patron@gmail.com',

  // Kayıtlar kaç gün saklansın? Daha eskiler otomatik silinir.
  saklamaGun: 365,

  // Firebase Console > Proje ayarları > Web uygulaması > firebaseConfig
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  }
};
