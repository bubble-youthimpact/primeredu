// Web app config from Firebase Console > Project settings > Your apps. This is public by design; access is controlled by firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyDEXVwuxg8tK2O8InZ5rOxqG9Z7FFchWUo",
  authDomain: "primer-a797e.firebaseapp.com",
  projectId: "primer-a797e",
  storageBucket: "primer-a797e.firebasestorage.app",
  messagingSenderId: "116283833875",
  appId: "1:116283833875:web:d5c76317ca0e4ea43d09e6"
};
// Google Apps Script web app that emails each form request (ends in /exec). While empty, no email is sent.
export const notifyUrl = "https://script.google.com/macros/s/AKfycbxC0hAmdXzCrzmYXoIyBdPPIlqnUoVxFluhuQldFhit5OzESKOGZqJAsRxon0dRfzpPXw/exec";
