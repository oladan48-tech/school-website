import { useState, useEffect, useRef } from 'react';
<<<<<<< HEAD
import student1 from './assets/Student1.jpg';
import student2 from './assets/Student2.jpg';
import student3 from './assets/Student3.jpg';
import student4 from './assets/Student4.jpg';
import logo from './assets/luciana-logo.png';
import PACCardRetrieval from './components/PACCardRetrieval';
import ResultModal from './components/ResultModal';   // ← NEW
=======
import student1 from './assets/Student1.jpg';   // replace with CHIFAK images
import student2 from './assets/Student2.jpg';
import student3 from './assets/Student3.jpg';
import student4 from './assets/Student4.jpg';
import PACCardRetrieval from './components/PACCardRetrieval';
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5

// ---------------------- Intersection Observer Hook ----------------------
function useInView(options = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        observer.unobserve(entry.target);
      }
    }, options);
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [options]);

  return [ref, inView];
}

// ---------------------- Image Carousel (slightly different style) ----------------------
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
    return <div className="h-80 bg-gray-200 rounded-3xl animate-pulse" />;

  return (
    <div className="relative w-full h-80 md:h-96 rounded-3xl overflow-hidden shadow-2xl group">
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
      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2">
        {images.map((_, idx) => (
          <button
            key={idx}
            className={`w-3 h-3 rounded-full transition-all duration-300 ${
              idx === current ? 'bg-white scale-125 shadow-lg' : 'bg-white/50 hover:bg-white/80'
            }`}
            onClick={() => setCurrent(idx)}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------- Animated Visibility Wrapper ----------------------
function AnimateOnView({ children, className = '', direction = 'up' }) {
  const [ref, inView] = useInView({ threshold: 0.15 });
  const translateMap = {
    up: 'translateY(40px)',
    left: 'translateX(-40px)',
    right: 'translateX(40px)',
  };
  return (
<<<<<<< HEAD
    <div ref={ref} className={`fade-in-up ${inView ? 'visible' : ''} ${className}`}>
=======
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${className}`}
      style={{
        opacity: inView ? 1 : 0,
        transform: inView ? 'translate(0,0)' : translateMap[direction],
      }}
    >
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
      {children}
    </div>
  );
}

// ---------------------- Main App ----------------------
export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);   // ← NEW

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

<<<<<<< HEAD
  // ---------- Contact form state (includes file) ----------
=======
  // Contact form
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
<<<<<<< HEAD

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
    setUploadStatus('Uploading...');
    setTimeout(() => {
      setUploadStatus('✅ Document attached successfully!');
=======
  const handleFileChange = (e) => { if (e.target.files[0]) setFile(e.target.files[0]); };
  const handleDrop = (e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]); };

  const handleSubmit = (e) => {
    e.preventDefault();
    setUploadStatus('Sending...');
    setTimeout(() => {
      setUploadStatus('✅ Message sent successfully!');
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
      setTimeout(() => setUploadStatus(''), 3000);
    }, 1500);
  };

  const studentImages = [student1, student2, student3, student4];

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
    <div className="min-h-screen bg-white text-slate-800 font-sans">
      <style>{`
<<<<<<< HEAD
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
        .drop-zone { transition: border-color 0.2s, background-color 0.2s; }
        .drop-zone.drag-over { border-color: #1e3a8a; background-color: #eff6ff; }
=======
        .drop-zone { transition: border-color 0.2s, background-color 0.2s; }
        .drop-zone.drag-over { border-color: #059669; background-color: #ecfdf5; }
        .bg-hero {
          background-image: url('${student1}');
          background-size: cover;
          background-position: center;
        }
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
      `}</style>

      {/* ====== Header ====== */}
      <header
        className={`fixed top-0 w-full z-50 transition-all duration-300 ${
<<<<<<< HEAD
          scrolled ? 'bg-white/90 backdrop-blur-md shadow-md py-3' : 'bg-white py-5'
        }`}
      >
        <div className="container mx-auto px-6 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="Luciana College Logo"
              className="h-12 w-12 md:h-14 md:w-14 object-cover rounded-full shadow-md"
            />
            <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-gradient-to-r from-blue-900 to-indigo-700 bg-clip-text text-transparent leading-tight">
              LUCIANA<br />COLLEGE
            </h1>
          </div>
          <nav className="hidden md:flex space-x-8 font-medium text-slate-700">
            <a href="#home" className="hover:text-blue-800 transition">Home</a>
            <a href="#about" className="hover:text-blue-800 transition">About</a>
            <a href="#features" className="hover:text-blue-800 transition">Features</a>
            <a href="#gallery" className="hover:text-blue-800 transition">Gallery</a>
            <a href="#contact" className="hover:text-blue-800 transition">Contact</a>
=======
          scrolled ? 'bg-white/95 backdrop-blur-md shadow-md py-3' : 'bg-transparent py-5'
        }`}
      >
        <div className="container mx-auto px-6 flex justify-between items-center">
          <h1 className="text-3xl md:text-4xl font-black tracking-tight text-green-800">
            CHIFAK SCHOOL<span className="text-yellow-500">.</span>
          </h1>
          <nav className="hidden md:flex items-center space-x-8 font-medium text-slate-700">
            <a href="#home" className="hover:text-green-700 transition">Home</a>
            <a href="#about" className="hover:text-green-700 transition">About</a>
            <a href="#pac-card" className="hover:text-green-700 transition">PAC Card</a>
            <a href="#gallery" className="hover:text-green-700 transition">Gallery</a>
            <a href="#contact" className="hover:text-green-700 transition">Contact</a>
            <a
              href="#contact"
              className="px-5 py-2 bg-green-700 text-white rounded-full shadow-md hover:bg-green-800 transition"
            >
              Apply Now
            </a>
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
          </nav>
        </div>
      </header>

<<<<<<< HEAD
      {/* ====== Hero Section ====== */}
      <section id="home" className="pt-32 pb-20 md:pt-40 bg-gradient-to-b from-blue-50 to-white">
        <div className="container mx-auto px-6 flex flex-col md:flex-row items-center gap-12">
          <FadeInUp className="flex-1 text-center md:text-left">
            <h2 className="text-4xl md:text-5xl font-extrabold text-slate-800 leading-tight">
              Building Future <span className="text-blue-900">Leaders</span>
=======
      {/* ====== Hero Section (Full-width background overlay) ====== */}
      <section id="home" className="relative pt-32 pb-24 md:pt-44 md:pb-36 bg-hero bg-no-repeat bg-cover bg-center">
        <div className="absolute inset-0 bg-gradient-to-r from-green-900/80 to-green-800/60"></div>
        <div className="container mx-auto px-6 relative z-10 text-center text-white">
          <AnimateOnView direction="up">
            <h2 className="text-4xl md:text-6xl font-extrabold leading-tight mb-4">
              Leaving a <span className="text-yellow-400">Legacy</span> 
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
            </h2>
            <p className="text-lg md:text-xl text-green-100 max-w-2xl mx-auto mb-10">
              A tradition of academic excellence, moral discipline, and digital innovation.
            </p>
<<<<<<< HEAD
            <div className="mt-8 flex flex-col items-center md:items-start gap-3">
              {/* CHANGED: opens the Result Modal instead of redirecting */}
              <button
                onClick={() => setShowResultModal(true)}
                className="group relative inline-flex items-center justify-center px-8 py-4 text-lg font-bold text-white bg-blue-900 rounded-full overflow-hidden shadow-lg transition-all duration-300 hover:shadow-2xl hover:scale-105"
              >
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-blue-700 to-indigo-700 opacity-0 group-hover:opacity-100 transition-opacity"></span>
                <span className="relative flex items-center gap-2">
                  📊 Check Result
                  <span className="group-hover:translate-x-1 transition-transform">→</span>
                </span>
              </button>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-3 w-3 rounded-full bg-green-500 animate-pulse"></span>
                <span className="text-sm text-slate-500">
                  Access codes allow parents to link their child's profile. Each code is unique to one student and expires after 90 days
                </span>
              </div>
            </div>
          </FadeInUp>

          <FadeInUp className="flex-1 w-full">
            <ImageCarousel images={studentImages} />
          </FadeInUp>
        </div>
      </section>

      {/* ====== PAC Card Retrieval Section ====== */}
      <section id="pac-card" className="py-16 bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="container mx-auto px-6">
          <FadeInUp>
            <h2 className="text-3xl font-bold text-center mb-4 text-slate-800">
              🔑 Get Your Digital PAC Card
            </h2>
            <p className="text-center text-slate-500 mb-10 max-w-xl mx-auto">
              No need to wait for a WhatsApp message. Retrieve your access card instantly using your child's Student ID.
            </p>
          </FadeInUp>
          <PACCardRetrieval />
        </div>
      </section>

      {/* ====== Quick Stats ====== */}
      <section id="about" className="py-16 bg-white">
=======
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <a
                href="https://acadevs.netlify.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-8 py-4 bg-yellow-500 hover:bg-yellow-400 text-slate-900 font-bold rounded-full shadow-xl transition transform hover:scale-105"
              >
                📊 Check Result
              </a>
              <a
                href="#pac-card"
                className="px-8 py-4 border-2 border-white/60 hover:bg-white/10 text-white font-bold rounded-full transition"
              >
                🎓 Get PAC Card
              </a>
            </div>
          </AnimateOnView>
        </div>
      </section>

      {/* ====== Floating Stats Bar ====== */}
      <div className="relative -mt-16 z-20 container mx-auto px-6">
        <div className="bg-white rounded-3xl shadow-2xl p-6 md:p-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-3xl font-extrabold text-green-800">100+</div>
            <div className="text-slate-500">Students</div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-green-800">97%</div>
            <div className="text-slate-500">Pass Rate</div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-green-800">15+</div>
            <div className="text-slate-500">Teachers</div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-green-800">12+</div>
            <div className="text-slate-500">Years</div>
          </div>
        </div>
      </div>

      {/* ====== Why Choose Us ====== */}
      <section id="about" className="pt-20 pb-16">
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
        <div className="container mx-auto px-6">
          <AnimateOnView direction="up">
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-12 text-slate-800">
              Why CHIFAK?
            </h2>
          </AnimateOnView>
          <div className="grid md:grid-cols-3 gap-10">
            <AnimateOnView direction="left">
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center text-4xl mb-4">
                  💻
                </div>
                <h3 className="text-xl font-bold mb-2">Advanced ICT Lab</h3>
                <p className="text-slate-500">Fully equipped modern computer centre for digital literacy.</p>
              </div>
            </AnimateOnView>
            <AnimateOnView direction="up">
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center text-4xl mb-4">
                  📱
                </div>
                <h3 className="text-xl font-bold mb-2">Parent Portal</h3>
                <p className="text-slate-500">Instant access to results, attendance, and school updates.</p>
              </div>
            </AnimateOnView>
            <AnimateOnView direction="right">
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center text-4xl mb-4">
                  🏆
                </div>
                <h3 className="text-xl font-bold mb-2">Proven Excellence</h3>
                <p className="text-slate-500">Consistently top performance in national examinations.</p>
              </div>
            </AnimateOnView>
          </div>
        </div>
      </section>

      {/* ====== PAC Card Retrieval Banner ====== */}
      <section id="pac-card" className="py-16 bg-gradient-to-br from-green-100 via-white to-yellow-50">
        <div className="container mx-auto px-6">
          <div className="max-w-2xl mx-auto bg-white/80 backdrop-blur-md rounded-3xl shadow-2xl p-8 md:p-10">
            <AnimateOnView direction="up">
              <h2 className="text-3xl font-bold text-center mb-3 text-slate-800">
                🔑 Your Digital Access Card
              </h2>
              <p className="text-center text-slate-500 mb-8">
                Enter your child's Student ID to get the PAC card instantly – no WhatsApp needed.
              </p>
              <PACCardRetrieval />
            </AnimateOnView>
          </div>
        </div>
      </section>

<<<<<<< HEAD
      {/* ====== Gallery ====== */}
=======
      {/* ====== Gallery (Grid with lightbox feel) ====== */}
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
      <section id="gallery" className="py-16 bg-white">
        <div className="container mx-auto px-6">
          <AnimateOnView direction="up">
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-10 text-slate-800">
              School Life
            </h2>
          </AnimateOnView>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {studentImages.map((img, idx) => (
              <AnimateOnView key={idx} direction={idx % 2 === 0 ? 'left' : 'right'}>
                <div className="rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition transform hover:scale-[1.02]">
                  <img src={img} alt={`Gallery ${idx + 1}`} className="w-full h-48 object-cover" />
                </div>
              </AnimateOnView>
            ))}
          </div>
        </div>
      </section>

<<<<<<< HEAD
      {/* ====== Contact Section ====== */}
      <section id="contact" className="py-16 bg-slate-50">
        <div className="container mx-auto px-6 max-w-2xl">
          <FadeInUp>
            <h2 className="text-3xl font-bold text-center mb-4 text-slate-800">
              Admission In Progress
            </h2>
            <p className="text-center text-slate-500 mb-10">
              Fill the below form to apply.
            </p>
          </FadeInUp>
          <FadeInUp>
            <form onSubmit={handleSubmit} className="space-y-6 bg-white p-8 rounded-2xl shadow-lg">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text" name="name" required value={form.name}
                  onChange={handleChange} placeholder="John Doe"
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                <input
                  type="email" name="email" required value={form.email}
                  onChange={handleChange} placeholder="you@example.com"
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Message</label>
                <textarea
                  name="message" rows="4" required value={form.message}
                  onChange={handleChange} placeholder="Your message..."
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition resize-none"
                ></textarea>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Attach Document (optional)
                </label>
                <div
                  className={`drop-zone border-2 border-dashed border-slate-300 rounded-xl p-6 text-center cursor-pointer transition ${
                    dragOver ? 'drag-over' : 'hover:border-blue-500'
                  }`}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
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
                        onClick={(e) => { e.stopPropagation(); setFile(null); }}
                        className="text-red-500 hover:text-red-700 ml-2"
                      >✕</button>
                    </div>
                  ) : (
                    <div className="text-slate-500">
                      <p className="font-medium">Drag & drop your file here</p>
                      <p className="text-sm mt-1">or click to browse</p>
                    </div>
                  )}
                  <input id="fileInput" type="file" className="hidden" onChange={handleFileChange} />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition-all duration-300"
              >
                Send Message
              </button>
              {uploadStatus && (
                <p className="text-center text-sm text-green-600 font-medium animate-pulse">{uploadStatus}</p>
              )}
            </form>
          </FadeInUp>
        </div>
      </section>

      {/* ====== Footer ====== */}
      <footer className="bg-slate-900 text-slate-300 py-10">
        <div className="container mx-auto px-6 text-center">
          <p className="text-sm">© 2026 Excellent Academy – All rights reserved.</p>
          <p className="text-xs mt-2 text-slate-500">
            📍 Isashi Street Lasu Ojo, Lagos | 📞 +234 801 234 5678 | ✉️ admin@luciana.com
          </p>
=======
      {/* ====== Contact Section (Two-Column) ====== */}
      <section id="contact" className="py-16 bg-slate-50">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="grid md:grid-cols-2 gap-10 items-start">
            <AnimateOnView direction="left">
              <div>
                <h2 className="text-3xl md:text-4xl font-bold mb-6 text-slate-800">
                  Get In Touch
                </h2>
                <p className="text-slate-500 mb-6">
                  We’d love to hear from you. Fill in the form and our admissions team will reach out shortly.
                </p>
                <div className="space-y-4 text-slate-600">
                  <p><strong>📍</strong> Oke Era Road, Lagos</p>
                  <p><strong>📞</strong> +234 907 883 2497</p>
                  <p><strong>✉️</strong> info@chifakschool.com</p>
                </div>
              </div>
            </AnimateOnView>

            <AnimateOnView direction="right">
              <form onSubmit={handleSubmit} className="space-y-6 bg-white p-8 rounded-3xl shadow-xl">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text" name="name" required value={form.name}
                    onChange={handleChange} placeholder="John Doe"
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email" name="email" required value={form.email}
                    onChange={handleChange} placeholder="you@example.com"
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Message</label>
                  <textarea
                    name="message" rows="4" required value={form.message}
                    onChange={handleChange} placeholder="Your message..."
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 transition resize-none"
                  ></textarea>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Attach Document (optional)</label>
                  <div
                    className={`drop-zone border-2 border-dashed border-slate-300 rounded-xl p-6 text-center cursor-pointer transition ${
                      dragOver ? 'drag-over' : 'hover:border-green-500'
                    }`}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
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
                          onClick={(e) => { e.stopPropagation(); setFile(null); }}
                          className="text-red-500 hover:text-red-700 ml-2"
                        >✕</button>
                      </div>
                    ) : (
                      <div className="text-slate-500">
                        <p className="font-medium">Drag & drop your file here</p>
                        <p className="text-sm mt-1">or click to browse</p>
                      </div>
                    )}
                    <input id="fileInput" type="file" className="hidden" onChange={handleFileChange} />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-3 bg-green-700 hover:bg-green-800 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition-all duration-300"
                >
                  Send Message
                </button>
                {uploadStatus && (
                  <p className="text-center text-sm text-green-600 font-medium animate-pulse">{uploadStatus}</p>
                )}
              </form>
            </AnimateOnView>
          </div>
        </div>
      </section>

      {/* ====== Footer (Multi-column) ====== */}
      <footer className="bg-slate-900 text-slate-300 py-12">
        <div className="container mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-8 mb-8">
            <div>
              <h4 className="text-xl font-bold text-white mb-4">CHIFAK SCHOOL</h4>
              <p className="text-sm">Empowering young minds for a brighter future. Quality education since 2014.</p>
            </div>
            <div>
              <h4 className="text-xl font-bold text-white mb-4">Quick Links</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#home" className="hover:text-green-400">Home</a></li>
                <li><a href="#about" className="hover:text-green-400">About</a></li>
                <li><a href="#pac-card" className="hover:text-green-400">PAC Card</a></li>
                <li><a href="#gallery" className="hover:text-green-400">Gallery</a></li>
                <li><a href="#contact" className="hover:text-green-400">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xl font-bold text-white mb-4">Contact</h4>
              <ul className="space-y-2 text-sm">
                <li>📍 Oke era Road, Lagos</li>
                <li>📞 +234 907 883 2497</li>
                <li>✉️ info@chifakschool.com</li>
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-700 pt-6 text-center text-sm">
            <p>© 2026 CHIFAK SCHOOL – All rights reserved.</p>
          </div>
>>>>>>> d0ba2e5287d10c2579cfda9bf68aa1fbe10b42a5
        </div>
      </footer>

      {/* ====== Result Modal ====== */}
      <ResultModal
        isOpen={showResultModal}
        onClose={() => setShowResultModal(false)}
      />
    </div>
  );
}