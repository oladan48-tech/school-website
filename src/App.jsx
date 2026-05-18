import { useState, useEffect, useRef } from 'react';

// ---------------------- Custom Hook: Intersection Observer ----------------------
function useInView(options = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        observer.unobserve(entry.target); // animate only once
      }
    }, options);
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [options]);

  return [ref, inView];
}

// ---------------------- Image Carousel Component ----------------------
function ImageCarousel({ images }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!images || images.length === 0) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % images.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [images]);

  if (!images || images.length === 0)
    return <div className="h-80 bg-gray-200 rounded-2xl animate-pulse" />;

  return (
    <div className="relative w-full h-80 md:h-96 rounded-2xl overflow-hidden shadow-2xl group">
      {images.map((src, idx) => (
        <div
          key={idx}
          className={`absolute inset-0 transition-opacity duration-1000 ${
            idx === current ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <img
            src={src}
            alt={`Student slide ${idx + 1}`}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        </div>
      ))}
      {/* Dot indicators */}
      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2">
        {images.map((_, idx) => (
          <button
            key={idx}
            className={`w-3 h-3 rounded-full transition-all duration-300 ${
              idx === current ? 'bg-white scale-110 shadow' : 'bg-white/50 hover:bg-white/80'
            }`}
            onClick={() => setCurrent(idx)}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------- FadeInUp Wrapper ----------------------
function FadeInUp({ children, className = '' }) {
  const [ref, inView] = useInView({ threshold: 0.2 });
  return (
    <div
      ref={ref}
      className={`fade-in-up ${inView ? 'visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

// ---------------------- Main App ----------------------
export default function App() {
  const [scrolled, setScrolled] = useState(false);

  // ---------- Header scroll effect ----------
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // ---------- Contact form state (includes file) ----------
  const [form, setForm] = useState({
    name: '',
    email: '',
    message: '',
  });
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleFileChange = (e) => {
    if (e.target.files[0]) setFile(e.target.files[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // Simulate file upload
    setUploadStatus('Uploading...');
    setTimeout(() => {
      setUploadStatus('✅ Document attached successfully!');
      // Reset after 3 sec
      setTimeout(() => setUploadStatus(''), 3000);
    }, 1500);
  };

  // ---------- Student images (random black students) ----------
  const studentImages = [
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1531482615713-2afd69097998?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1509062522246-3755977927d7?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1543165796-5426273eaab3?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80',
  ];

  // ---------- Smooth scroll for anchor links ----------
  useEffect(() => {
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* ====== Custom CSS for animations ====== */}
      <style>{`
        .fade-in-up {
          opacity: 0;
          transform: translateY(30px);
          transition: opacity 0.7s cubic-bezier(0.25, 0.46, 0.45, 0.94),
                      transform 0.7s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        }
        .fade-in-up.visible {
          opacity: 1;
          transform: translateY(0);
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        .animate-float {
          animation: float 4s ease-in-out infinite;
        }
        .drop-zone {
          transition: border-color 0.2s, background-color 0.2s;
        }
        .drop-zone.drag-over {
          border-color: #1e3a8a;
          background-color: #eff6ff;
        }
      `}</style>

      {/* ====== Header ====== */}
      <header
        className={`fixed top-0 w-full z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-white/90 backdrop-blur-md shadow-md py-3'
            : 'bg-white py-5'
        }`}
      >
        <div className="container mx-auto px-6 flex justify-between items-center">
          <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-gradient-to-r from-blue-900 to-indigo-700 bg-clip-text text-transparent">
            LUCIANA<br />COLLEGE
          </h1>
          <nav className="hidden md:flex space-x-8 font-medium text-slate-700">
            <a href="#home" className="hover:text-blue-800 transition">Home</a>
            <a href="#about" className="hover:text-blue-800 transition">About</a>
            <a href="#features" className="hover:text-blue-800 transition">Features</a>
            <a href="#gallery" className="hover:text-blue-800 transition">Gallery</a>
            <a href="#contact" className="hover:text-blue-800 transition">Contact</a>
          </nav>
        </div>
      </header>

      {/* ====== Hero Section (with carousel) ====== */}
      <section
        id="home"
        className="pt-32 pb-20 md:pt-40 bg-gradient-to-b from-blue-50 to-white"
      >
        <div className="container mx-auto px-6 flex flex-col md:flex-row items-center gap-12">
          {/* Left content */}
          <FadeInUp className="flex-1 text-center md:text-left">
            <h2 className="text-4xl md:text-5xl font-extrabold text-slate-800 leading-tight">
              Building Future <span className="text-blue-900">Leaders</span>
            </h2>
            <p className="mt-4 text-lg text-slate-600 max-w-lg mx-auto md:mx-0">
              Quality education & modern digital learning for every child.
            </p>
            <div className="mt-8 flex flex-col items-center md:items-start gap-3">
              <a
                href="https://69df8cffe7184106bdf21915--acatool.netlify.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative inline-flex items-center justify-center px-8 py-4 text-lg font-bold text-white bg-blue-900 rounded-full overflow-hidden shadow-lg transition-all duration-300 hover:shadow-2xl hover:scale-105"
              >
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-blue-700 to-indigo-700 opacity-0 group-hover:opacity-100 transition-opacity"></span>
                <span className="relative flex items-center gap-2">
                  📊 Check Result
                  <span className="group-hover:translate-x-1 transition-transform">→</span>
                </span>
              </a>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-3 w-3 rounded-full bg-green-500 animate-pulse"></span>
                <span className="text-sm text-slate-500">
                  Follow above link and enter you school ID and PAC code
                </span>
              </div>
            </div>
          </FadeInUp>

          {/* Right image carousel */}
          <FadeInUp className="flex-1 w-full">
            <ImageCarousel images={studentImages} />
          </FadeInUp>
        </div>
      </section>

      {/* ====== Quick Stats (with scroll animation) ====== */}
      <section id="about" className="py-16 bg-white">
        <div className="container mx-auto px-6">
          <FadeInUp>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
              <div className="p-4">
                <div className="text-3xl font-extrabold text-blue-900">150+</div>
                <div className="text-slate-500">Students</div>
              </div>
              <div className="p-4">
                <div className="text-3xl font-extrabold text-blue-900">98%</div>
                <div className="text-slate-500">Pass Rate</div>
              </div>
              <div className="p-4">
                <div className="text-3xl font-extrabold text-blue-900">20+</div>
                <div className="text-slate-500">Teachers</div>
              </div>
              <div className="p-4">
                <div className="text-3xl font-extrabold text-blue-900">10+</div>
                <div className="text-slate-500">Years of Excellence</div>
              </div>
            </div>
          </FadeInUp>
        </div>
      </section>

      {/* ====== Features ====== */}
      <section id="features" className="py-16 bg-slate-50">
        <div className="container mx-auto px-6">
          <FadeInUp>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="group bg-white p-6 rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 text-center cursor-default">
                <div className="text-4xl mb-3 group-hover:scale-110 transition-transform">💻</div>
                <h3 className="text-xl font-bold text-slate-800">ICT Lab</h3>
                <p className="text-slate-500 mt-2">Modern computer facilities</p>
              </div>
              <div className="group bg-white p-6 rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 text-center cursor-default">
                <div className="text-4xl mb-3 group-hover:scale-110 transition-transform">📱</div>
                <h3 className="text-xl font-bold text-slate-800">Parent Portal</h3>
                <p className="text-slate-500 mt-2">Real‑time results & updates</p>
              </div>
              <div className="group bg-white p-6 rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 text-center cursor-default">
                <div className="text-4xl mb-3 group-hover:scale-110 transition-transform">🏆</div>
                <h3 className="text-xl font-bold text-slate-800">Excellence</h3>
                <p className="text-slate-500 mt-2">Top academic performance</p>
              </div>
            </div>
          </FadeInUp>
        </div>
      </section>

      {/* ====== Gallery / More Student Images ====== */}
      <section id="gallery" className="py-16 bg-white">
        <div className="container mx-auto px-6">
          <FadeInUp>
            <h2 className="text-3xl font-bold text-center mb-10 text-slate-800">
              Our Vibrant Community
            </h2>
          </FadeInUp>
          <FadeInUp>
            <ImageCarousel images={studentImages} />
          </FadeInUp>
        </div>
      </section>

      {/* ====== Contact Section with File Attachment ====== */}
      <section id="contact" className="py-16 bg-slate-50">
        <div className="container mx-auto px-6 max-w-2xl">
          <FadeInUp>
            <h2 className="text-3xl font-bold text-center mb-4 text-slate-800">
              Get In Touch
            </h2>
            <p className="text-center text-slate-500 mb-10">
              Have questions? Drop us a message. You can also attach a document.
            </p>
          </FadeInUp>
          <FadeInUp>
            <form onSubmit={handleSubmit} className="space-y-6 bg-white p-8 rounded-2xl shadow-lg">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  value={form.name}
                  onChange={handleChange}
                  placeholder="John Doe"
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>
              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>
              {/* Message */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Message
                </label>
                <textarea
                  name="message"
                  rows="4"
                  required
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Your message..."
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition resize-none"
                ></textarea>
              </div>

              {/* File Upload (drag & drop) */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Attach Document (optional)
                </label>
                <div
                  className={`drop-zone border-2 border-dashed border-slate-300 rounded-xl p-6 text-center cursor-pointer transition ${
                    dragOver ? 'drag-over' : 'hover:border-blue-500'
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById('fileInput')?.click()}
                >
                  {file ? (
                    <div className="flex items-center justify-center gap-2 text-slate-700">
                      <span>📄</span>
                      <span className="font-medium truncate max-w-xs">{file.name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFile(null);
                        }}
                        className="text-red-500 hover:text-red-700 ml-2"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div className="text-slate-500">
                      <p className="font-medium">Drag & drop your file here</p>
                      <p className="text-sm mt-1">or click to browse</p>
                    </div>
                  )}
                  <input
                    id="fileInput"
                    type="file"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition-all duration-300"
              >
                Send Message
              </button>
              {uploadStatus && (
                <p className="text-center text-sm text-green-600 font-medium animate-pulse">
                  {uploadStatus}
                </p>
              )}
            </form>
          </FadeInUp>
        </div>
      </section>

      {/* ====== Footer ====== */}
      <footer className="bg-slate-900 text-slate-300 py-10">
        <div className="container mx-auto px-6 text-center">
          <p className="text-sm">
            © 2026 Excellent Academy – All rights reserved.
          </p>
          <p className="text-xs mt-2 text-slate-500">
            📍 Isashi Street Lasu Ojo, Lagos | 📞 +234 801 234 5678 | ✉️ admin@luciana.com
          </p>
        </div>
      </footer>
    </div>
  );
}