import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ref, query, orderByChild, equalTo, get } from 'firebase/database';
<<<<<<< HEAD
import { acadevDb } from '../acaDevfirebaseConfig';


const PORTAL_URL = 'https://acadevs.netlify.app/';
const SCHOOL_ID = 'LUCIANA+';
const SCHOOL_NAME = 'Luciana College';
=======
import { acadevDb } from '../acaDevfirebaseConfig'; // your Acadev database config

const PORTAL_URL = 'https://acadevs.netlify.app/';
const SCHOOL_ID = 'CHIFAK_';          // must match exactly the schoolId in your database
const SCHOOL_NAME = 'CHIFAK SCHOOL';
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5

export default function PACCardRetrieval() {
  const [showSearch, setShowSearch] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [parentName, setParentName] = useState('');
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!studentId.trim()) return;

    setLoading(true);
    setError('');
    setCards([]);

    try {
      const dbRef = ref(acadevDb, 'accessCodes');
      const q = query(dbRef, orderByChild('studentId'), equalTo(studentId.trim()));
      const snapshot = await get(q);

      if (!snapshot.exists()) {
        setError('No PAC card found for this Student ID.');
        setLoading(false);
        return;
      }

      const found = [];
      snapshot.forEach((child) => {
        const card = child.val();
<<<<<<< HEAD
        if (card.schoolId === SCHOOL_ID && card.expiresAt > Date.now()) {
=======
        // Keep only cards belonging to this school and not expired
        if (card.schoolId === SCHOOL_ID && card.expiresAt > Date.now()) {
          // Optional: filter by parent name if provided
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
          if (
            parentName.trim() &&
            !card.parentName?.toLowerCase().includes(parentName.trim().toLowerCase())
          ) {
            return;
          }
          found.push({
            code: child.key,
            studentName: card.studentName || 'Student',
            parentName: card.parentName || '',
            className: card.className || '',
            image: card.image || '',
            expiresAt: card.expiresAt,
          });
        }
      });

      if (found.length === 0) {
        setError('No valid card found for the provided details.');
      } else {
        setCards(found);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to retrieve card. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetSearch = () => {
    setShowSearch(false);
    setStudentId('');
    setParentName('');
    setCards([]);
    setError('');
  };

  return (
    <div>
      {!showSearch && (
        <div className="text-center py-8">
          <button
            onClick={() => setShowSearch(true)}
<<<<<<< HEAD
            className="px-8 py-4 bg-gradient-to-r from-blue-900 to-indigo-700 text-white text-lg font-bold rounded-full shadow-xl hover:shadow-2xl hover:scale-105 transition-all duration-300"
=======
            className="px-8 py-4 bg-gradient-to-r from-green-700 to-emerald-600 text-white text-lg font-bold rounded-full shadow-xl hover:shadow-2xl hover:scale-105 transition-all duration-300"
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
          >
            🎓 Retrieve PAC Card
          </button>
          <p className="text-slate-500 mt-3 text-sm">
            Enter your child's Student ID to get your access card instantly.
          </p>
        </div>
      )}

      {showSearch && cards.length === 0 && (
        <div className="max-w-md mx-auto bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-center text-slate-800 mb-6">
            Find Your PAC Card
          </h2>
          <form onSubmit={handleSearch} className="space-y-4">
            <div>
<<<<<<< HEAD
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Student ID *
              </label>
=======
              <label className="block text-sm font-medium text-slate-700 mb-1">Student ID *</label>
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
              <input
                type="text"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
<<<<<<< HEAD
                placeholder="e.g., 54321"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Parent Name (optional)
              </label>
=======
                placeholder="Enter here"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Parent Name (optional)</label>
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
              <input
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
<<<<<<< HEAD
                placeholder="e.g., Mrs Bello"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
=======
                placeholder="Enter here"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500"
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
              />
            </div>
            <button
              type="submit"
              disabled={loading}
<<<<<<< HEAD
              className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-xl shadow-lg transition disabled:opacity-60"
=======
              className="w-full py-3 bg-green-700 hover:bg-green-800 text-white font-bold rounded-xl shadow-lg transition disabled:opacity-60"
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
            >
              {loading ? 'Searching...' : 'Lookup Card'}
            </button>
          </form>
          {error && (
<<<<<<< HEAD
            <div className="mt-4 bg-red-50 text-red-600 p-3 rounded-lg text-sm text-center">
              {error}
            </div>
=======
            <div className="mt-4 bg-red-50 text-red-600 p-3 rounded-lg text-sm text-center">{error}</div>
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
          )}
          <button
            onClick={resetSearch}
            className="mt-4 w-full text-sm text-slate-500 hover:text-slate-700 underline"
          >
            ← Cancel
          </button>
        </div>
      )}

      {cards.length > 0 && (
        <div className="space-y-8">
          {cards.map((card, idx) => (
            <DigitalCardWeb key={idx} card={card} />
          ))}
          <div className="text-center">
            <button
              onClick={resetSearch}
              className="mt-4 px-6 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium rounded-xl transition"
            >
              ← Search Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

<<<<<<< HEAD
=======
// Digital card display (same structure as before, adapted to CHIFAK)
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
function DigitalCardWeb({ card }) {
  const { code, studentName, parentName, className, image, expiresAt } = card;
  const portalLink = `${PORTAL_URL}?code=${code}&schoolId=${SCHOOL_ID}`;

  const copyCode = () => {
<<<<<<< HEAD
    navigator.clipboard.writeText(code).then(() => {
      alert('✅ Access code copied!');
    });
=======
    navigator.clipboard.writeText(code).then(() => alert('✅ Access code copied!'));
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
  };

  const shareCard = async () => {
    const shareData = {
      title: 'Digital Access Card',
      text: `🎓 Digital Access Card for ${studentName}\n\n🔑 Access Code: ${code}\n🔗 Portal: ${portalLink}\n\nExpires: ${
        expiresAt ? new Date(expiresAt).toLocaleDateString() : 'N/A'
      }`,
    };
    try {
<<<<<<< HEAD
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        alert('Sharing not supported. Copy the code and link manually.');
      }
=======
      if (navigator.share) await navigator.share(shareData);
      else alert('Sharing not supported. Copy the code and link manually.');
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
    } catch (err) {
      console.error(err);
    }
  };

<<<<<<< HEAD
  const formatExpiry = (timestamp) =>
    timestamp ? new Date(timestamp).toLocaleDateString() : 'N/A';

  return (
    <div className="w-full max-w-sm mx-auto rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br from-[#0b1a3b] via-[#1a2f5a] to-[#0b1a3b] text-white relative">
      {/* Gold accent bar */}
      <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-3/4 h-1 bg-yellow-400 rounded-b-lg opacity-90"></div>

      <div className="p-6 flex flex-col items-center">
        {/* Avatar + Verified badge */}
        <div className="relative mb-4">
          {image ? (
            <img
              src={image}
              alt={studentName}
              className="w-20 h-20 rounded-full border-4 border-yellow-400 object-cover"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center text-3xl font-bold border-4 border-yellow-400">
              {studentName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="absolute -bottom-1 -right-1 bg-green-500 w-6 h-6 rounded-full border-2 border-[#0b1a3b] flex items-center justify-center text-xs font-bold">
            ✓
          </div>
=======
  const formatExpiry = (timestamp) => (timestamp ? new Date(timestamp).toLocaleDateString() : 'N/A');

  return (
    <div className="w-full max-w-sm mx-auto rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br from-[#064e3b] via-[#065f46] to-[#064e3b] text-white relative">
      <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-3/4 h-1 bg-yellow-400 rounded-b-lg opacity-90"></div>

      <div className="p-6 flex flex-col items-center">
        {/* Avatar */}
        <div className="relative mb-4">
          {image ? (
            <img src={image} alt={studentName} className="w-20 h-20 rounded-full border-4 border-yellow-400 object-cover" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 flex items-center justify-center text-3xl font-bold border-4 border-yellow-400">
              {studentName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="absolute -bottom-1 -right-1 bg-green-500 w-6 h-6 rounded-full border-2 border-[#064e3b] flex items-center justify-center text-xs font-bold">✓</div>
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
        </div>

        {/* Student Details */}
        <h3 className="text-xl font-extrabold text-center">{studentName}</h3>
        {className && <p className="text-sm text-gray-300">📚 {className}</p>}
        {parentName && <p className="text-sm text-gray-400">👤 {parentName}</p>}
<<<<<<< HEAD
        <span className="mt-2 bg-yellow-400/20 text-yellow-300 text-xs font-semibold px-3 py-1 rounded-full">
          {SCHOOL_NAME}
        </span>

        {/* Access Code */}
        <div className="mt-5 w-full">
          <p className="text-xs text-gray-400 text-center mb-2 tracking-widest">
            PARENT ACCESS CODE
          </p>
          <button
            onClick={copyCode}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-700 py-3 rounded-full flex items-center justify-between px-6 shadow-lg hover:shadow-xl active:scale-[0.98] transition"
          >
            <span className="text-2xl font-extrabold tracking-wider">{code}</span>
            <span className="text-sm flex items-center gap-1 text-blue-100">
              📋 Copy Code
            </span>
=======
        <span className="mt-2 bg-yellow-400/20 text-yellow-300 text-xs font-semibold px-3 py-1 rounded-full">{SCHOOL_NAME}</span>

        {/* Access Code */}
        <div className="mt-5 w-full">
          <p className="text-xs text-gray-400 text-center mb-2 tracking-widest">PARENT ACCESS CODE</p>
          <button
            onClick={copyCode}
            className="w-full bg-gradient-to-r from-green-600 to-emerald-600 py-3 rounded-full flex items-center justify-between px-6 shadow-lg hover:shadow-xl active:scale-[0.98] transition"
          >
            <span className="text-2xl font-extrabold tracking-wider">{code}</span>
            <span className="text-sm flex items-center gap-1 text-green-100">📋 Copy Code</span>
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
          </button>
        </div>

        {/* QR Code */}
        <div className="mt-5 bg-white p-2 rounded-xl border-2 border-yellow-400">
          <QRCodeSVG value={portalLink} size={100} />
        </div>
        <p
          className="text-xs text-gray-300 mt-2 underline cursor-pointer hover:text-white"
          onClick={() => window.open(portalLink, '_blank')}
        >
          Scan QR or tap to open portal
        </p>

        {expiresAt && (
          <div className="mt-3 bg-red-500/20 text-red-200 text-xs font-semibold px-3 py-1 rounded-full">
            ⏳ Expires {formatExpiry(expiresAt)}
          </div>
        )}

        <p className="text-[10px] text-gray-500 mt-4 text-center">
          Powered by Rinsbon Technology | {SCHOOL_NAME}
        </p>

        {/* Share Button */}
        <button
          onClick={shareCard}
<<<<<<< HEAD
          className="mt-5 w-full bg-gradient-to-r from-green-500 to-green-600 py-3 rounded-full font-bold text-white shadow-lg hover:shadow-xl active:scale-[0.98] transition flex items-center justify-center gap-2"
=======
          className="mt-5 w-full bg-gradient-to-r from-yellow-500 to-yellow-600 py-3 rounded-full font-bold text-white shadow-lg hover:shadow-xl active:scale-[0.98] transition flex items-center justify-center gap-2"
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
        >
          <span>📤</span> Share Digital Card
        </button>
      </div>
    </div>
  );
<<<<<<< HEAD
}

=======
}
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
