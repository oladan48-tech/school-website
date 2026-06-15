// firebaseConfig.ts
import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';
import { getAuth } from 'firebase/auth';

const acadevConfig = {
 apiKey: "AIzaSyAHwVt1rCcw1tXiEEDr6DMg7RJqlJXqHT8",
  authDomain: "finapp-c1617.firebaseapp.com",
  databaseURL: "https://finapp-c1617-default-rtdb.firebaseio.com",
  projectId: "finapp-c1617",
  storageBucket: "finapp-c1617.appspot.com",
  messagingSenderId: "677804278862",
  appId: "1:677804278862:web:7e0be67aa85cf852a02f1f",
  measurementId: "G-45HBSK3BD7",
};



const acadevApp = initializeApp(acadevConfig, 'acadevApp');
export const acadevDb = getDatabase(acadevApp);