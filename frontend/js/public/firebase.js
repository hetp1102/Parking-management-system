import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, RecaptchaVerifier,
  signInWithPhoneNumber, onAuthStateChanged, signOut }
  from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js';

const app = initializeApp({
  // paste your firebaseConfig values here
});
const auth = getAuth(app);
const functions = getFunctions(app, 'asia-south1');
const fail = (id, err) => { console.error(err); $(id).textContent = err.message; };

// Keep the page in step with Firebase's login state
onAuthStateChanged(auth, u => {
  if (u) {
    if (user?.id !== u.uid) signIn({ id: u.uid, name: u.displayName || '',
      phone: (u.phoneNumber || '').slice(-10) });
  } else if (user) {
    user = null; save('sp_user', null); route();
  }
});

// Google login (replaces the demo button)
$('google').onclick = () =>
  signInWithPopup(auth, new GoogleAuthProvider()).catch(e => fail('loginErr', e));

// Phone login (replaces the demo OTP)
const box = document.body.appendChild(document.createElement('div'));
const verifier = new RecaptchaVerifier(auth, box, { size: 'invisible' });
let confirmation;

$('phoneForm').onsubmit = async e => {
  e.preventDefault();
  const n = mobile($('loginPhone').value);
  if (!n) return $('loginErr').textContent = 'Enter a valid 10-digit mobile number.';
  try {
    confirmation = await signInWithPhoneNumber(auth, '+91' + n, verifier);
    $('loginErr').textContent = '';
    $('otpHint').textContent = 'OTP sent to +91 ' + n;
    $('phoneForm').hidden = true; $('otpForm').hidden = false;
  } catch (err) { fail('loginErr', err); }
};
$('otpForm').onsubmit = async e => {
  e.preventDefault();
  try { await confirmation.confirm($('otp').value); resetLogin(); }
  catch (err) { fail('loginErr', err); }
};
$('logout').onclick = async () => { await signOut(auth); resetLogin(); };

// Payment
window.payForSlot = async hours => {
  $('submit').disabled = true;
  try {
    const { data } = await httpsCallable(functions, 'createOrder')({ hours });
    return await new Promise((resolve, reject) => {
      new Razorpay({
        key: data.key, order_id: data.orderId, amount: data.amount,
        currency: 'INR', name: 'SmartPark',
        handler: res => httpsCallable(functions, 'verifyPayment')(res)
          .then(() => resolve(true), reject),
        modal: { ondismiss: () => resolve(false) }
      }).open();
    });
  } catch (err) { fail('bookErr', err); return false; }
  finally { $('submit').disabled = false; }
};