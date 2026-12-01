// src/components/PACCardRetrieval.jsx (or .tsx)
// ─────────────────────────────────────────────────────────────────────────────
// PAC Card retrieval for Luciana College.
// Colours and layout matched to App.tsx (navy #0A1F44 + gold #C8A24B).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ref, query, orderByChild, equalTo, get } from 'firebase/database';
import { acadevDb } from '../acadevFirebaseConfig';

// ─── School constants ───
const PORTAL_URL = 'https://acadevs.netlify.app/';
const SCHOOL_ID = 'LUCIANA+';          // must match the schoolId in your database
const SCHOOL_NAME = 'Luciana College';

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

        // Keep only cards belonging to Luciana and not expired
        if (card.schoolId === SCHOOL_ID && card.expiresAt > Date.now()) {
          // Optional: filter by parent name if provided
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
      {/* ─── CTA ─── */}
      {!showSearch && (
        <div className="text-center py-8">
          <button
            onClick={() => setShowSearch(true)}
            className="px-8 py-4 bg-gradient-to-r from-[#0A1F44] to-[#0F2C5C] text-white text-lg font-bold rounded-full shadow-xl hover:shadow-2xl hover:scale-105 transition-all duration-300"
          >
            🎓 Retrieve PAC Card
          </button>
          <p className="text-slate-500 mt-3 text-sm">
            Enter your child's Student ID to get your access card instantly.
          </p>
        </div>
      )}

      {/* ─── Search form ─── */}
      {showSearch && cards.length === 0 && (
        <div className="max-w-md mx-auto bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-center text-[#0A1F44] mb-6">
            Find Your PAC Card
          </h2>
          <form onSubmit={handleSearch} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Student ID *
              </label>
              <input
                type="text"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="e.g., 54321"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0A1F44]/30 focus:border-[#0A1F44]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Parent Name (optional)
              </label>
              <input
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="e.g., Mrs Bello"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0A1F44]/30 focus:border-[#0A1F44]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#0A1F44] hover:bg-[#0F2C5C] text-white font-bold rounded-xl shadow-lg transition disabled:opacity-60"
            >
              {loading ? 'Searching...' : 'Lookup Card'}
            </button>
          </form>
          {error && (
            <div className="mt-4 bg-red-50 text-red-600 p-3 rounded-lg text-sm text-center">
              {error}
            </div>
          )}
          <button
            onClick={resetSearch}
            className="mt-4 w-full text-sm text-slate-500 hover:text-slate-700 underline"
          >
            ← Cancel
          </button>
        </div>
      )}

      {/* ─── Results ─── */}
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

// ─────────────────────────────────────────────────────────────────────────────
// Digital PAC card — Luciana navy + gold theme
// ─────────────────────────────────────────────────────────────────────────────
function DigitalCardWeb({ card }) {
  const { code, studentName, parentName, className, image, expiresAt } = card;
  const portalLink = `${PORTAL_URL}?code=${code}&schoolId=${SCHOOL_ID}`;

  const copyCode = () => {
    navigator.clipboard.writeText(code).then(() => {
      alert('✅ Access code copied!');
    });
  };

  const shareCard = async () => {
    const shareData = {
      title: 'Digital Access Card',
      text: `🎓 Digital Access Card for ${studentName}\n\n🔑 Access Code: ${code}\n🔗 Portal: ${portalLink}\n\nExpires: ${
        expiresAt ? new Date(expiresAt).toLocaleDateString() : 'N/A'
      }`,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        alert('Sharing not supported. Copy the code and link manually.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const formatExpiry = (timestamp) =>
    timestamp ? new Date(timestamp).toLocaleDateString() : 'N/A';

  return (
    <div className="w-full max-w-sm mx-auto rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br from-[#0A1F44] via-[#0F2C5C] to-[#0A1F44] text-white relative">
      {/* Gold accent bar */}
      <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-3/4 h-1 bg-[#C8A24B] rounded-b-lg opacity-90"></div>

      <div className="p-6 flex flex-col items-center">
        {/* Avatar + Verified badge */}
        <div className="relative mb-4">
          {image ? (
            <img
              src={image}
              alt={studentName}
              className="w-20 h-20 rounded-full border-4 border-[#C8A24B] object-cover"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-r from-[#0A1F44] to-[#1F3A6B] flex items-center justify-center text-3xl font-bold border-4 border-[#C8A24B]">
              {studentName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="absolute -bottom-1 -right-1 bg-emerald-500 w-6 h-6 rounded-full border-2 border-[#0A1F44] flex items-center justify-center text-xs font-bold">
            ✓
          </div>
        </div>

        {/* Student details */}
        <h3 className="text-xl font-extrabold text-center">{studentName}</h3>
        {className && <p className="text-sm text-gray-300">📚 {className}</p>}
        {parentName && <p className="text-sm text-gray-400">👤 {parentName}</p>}

        <span className="mt-2 bg-[#C8A24B]/20 text-[#C8A24B] text-xs font-semibold px-3 py-1 rounded-full">
          {SCHOOL_NAME}
        </span>

        {/* Access code */}
        <div className="mt-5 w-full">
          <p className="text-xs text-gray-400 text-center mb-2 tracking-widest">
            PARENT ACCESS CODE
          </p>
          <button
            onClick={copyCode}
            className="w-full bg-gradient-to-r from-[#0F2C5C] to-[#1F3A6B] py-3 rounded-full flex items-center justify-between px-6 shadow-lg hover:shadow-xl active:scale-[0.98] transition border border-white/10"
          >
            <span className="text-2xl font-extrabold tracking-wider">{code}</span>
            <span className="text-sm flex items-center gap-1 text-[#C8A24B]">
              📋 Copy Code
            </span>
          </button>
        </div>

        {/* QR code */}
        <div className="mt-5 bg-white p-2 rounded-xl border-2 border-[#C8A24B]">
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

        {/* Share */}
        <button
          onClick={shareCard}
          className="mt-5 w-full bg-gradient-to-r from-[#C8A24B] to-[#B8923E] py-3 rounded-full font-bold text-[#0A1F44] shadow-lg hover:shadow-xl active:scale-[0.98] transition flex items-center justify-center gap-2"
        >
          <span>📤</span> Share Digital Card
        </button>
      </div>
    </div>
  );
}