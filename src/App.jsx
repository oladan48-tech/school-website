import { useState, useEffect, useRef } from 'react';
import student1 from './assets/Student1.jpg';
import student2 from './assets/Student2.jpg';
import student3 from './assets/Student3.jpg';
import student4 from './assets/Student4.jpg';
import logo from './assets/luciana-logo.png';
import PACCardRetrieval from './components/PACCardRetrieval';
import ResultModal from './components/ResultModal';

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

// ---------------------- Image Carousel ----------------------
function ImageCarousel({ images }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!images || images.length === 0) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [images]);

  if (!images || images.length === 0)
    return <div className="h-80 bg-slate-100 rounded-2xl animate-pulse" />;

  return (
    <div className="relative w-full h-80 md:h-[500px] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-slate-200">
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
      <div className="absolute inset-0 bg-gradient-to-t from-[#0A1F44]/60 via-transparent to-transparent pointer-events-none" />
      <div className="absolute bottom-5 left-1/2 transform -translate-x-1/2 flex space-x-2 z-10">
        {images.map((_, idx) => (
          <button
            key={idx}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx === current ? 'bg-white w-8' : 'bg-white/50 w-1.5 hover:bg-white/80'
            }`}
            onClick={() => setCurrent(idx)}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------- Animate On View ----------------------
function AnimateOnView({ children, className = '', direction = 'up', delay = 0 }) {
  const [ref, inView] = useInView({ threshold: 0.12 });
  const translate = {
    up: 'translateY(32px)',
    left: 'translateX(-32px)',
    right: 'translateX(32px)',
    none: 'translate(0,0)',
  }[direction] || 'translateY(32px)';

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${className}`}
      style={{
        opacity: inView ? 1 : 0,
        transform: inView ? 'translate(0,0)' : translate,
        transitionDelay: `${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

// ---------------------- Main App ----------------------
export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Contact form
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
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
    setUploadStatus('Sending...');
    setTimeout(() => {
      setUploadStatus('✅ Message sent successfully!');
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
    <div className="min-h-screen bg-white text-slate-800 font-sans antialiased selection:bg-[#0A1F44] selection:text-white">
      <style>{`
        .drop-zone { transition: border-color 0.2s, background-color 0.2s; }
        .drop-zone.drag-over { border-color: #0A1F44; background-color: #F1F5FB; }
        .bg-hero {
          background-image: url('${student1}');
          background-size: cover;
          background-position: center;
        }
      `}</style>

      {/* ====== Announcement Bar ====== */}
      <div className="bg-[#0A1F44] text-white/90 text-xs md:text-sm">
        <div className="container mx-auto px-6 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C8A24B] animate-pulse" />
            <span>Admissions open for 2026/2027 session</span>
          </div>
          <div className="hidden md:flex items-center gap-6">
            <a href="tel:+2348032809609" className="hover:text-[#C8A24B] transition">
              📞 +234 8032809609
            </a>
            <a href="mailto:admin@luciana.com" className="hover:text-[#C8A24B] transition">
              ✉️ admin@luciana.com
            </a>
          </div>
        </div>
      </div>

      {/* ====== Header ====== */}
      <header
        className={`sticky top-0 w-full z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-white/95 backdrop-blur-md shadow-[0_1px_0_0_rgba(15,23,42,0.06)] py-3'
            : 'bg-white py-4'
        }`}
      >
        <div className="container mx-auto px-6 flex justify-between items-center">
          {/* ====== Brand (Logo + Name) ====== */}
          <a href="#home" className="flex items-center gap-3 group">
            <img
              src={logo}
              alt="Luciana College Logo"
              className="h-12 w-12 md:h-14 md:w-14 object-cover rounded-full shadow-sm ring-1 ring-slate-200 group-hover:ring-[#0A1F44]/30 transition flex-shrink-0"
            />
            <div className="leading-tight">
              <div className="text-[10px] md:text-[11px] tracking-[0.22em] text-[#C8A24B] font-semibold uppercase">
                Est. 1999
              </div>
              <div className="text-xl md:text-2xl font-black tracking-tight text-[#0A1F44]">
                LUCIANA <span className="font-light">COLLEGE</span>
              </div>
            </div>
          </a>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center space-x-8 font-medium text-slate-700">
            <a href="#home" className="hover:text-[#0A1F44] transition relative group">
              Home
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-[#C8A24B] group-hover:w-full transition-all" />
            </a>
            <a href="#about" className="hover:text-[#0A1F44] transition relative group">
              About
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-[#C8A24B] group-hover:w-full transition-all" />
            </a>
            <a href="#pac-card" className="hover:text-[#0A1F44] transition relative group">
              PAC Card
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-[#C8A24B] group-hover:w-full transition-all" />
            </a>
            <a href="#gallery" className="hover:text-[#0A1F44] transition relative group">
              Gallery
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-[#C8A24B] group-hover:w-full transition-all" />
            </a>
            <a href="#contact" className="hover:text-[#0A1F44] transition relative group">
              Contact
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-[#C8A24B] group-hover:w-full transition-all" />
            </a>
            <button
              onClick={() => setShowResultModal(true)}
              className="px-5 py-2.5 bg-[#0A1F44] text-white text-sm font-semibold rounded-full shadow-md hover:bg-[#0F2C5C] hover:shadow-lg transition"
            >
              Check Result
            </button>
          </nav>

          {/* Mobile menu button */}
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 text-[#0A1F44]"
            aria-label="Toggle menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d={mobileMenuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}
              />
            </svg>
          </button>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-slate-100">
            <div className="container mx-auto px-6 py-4 flex flex-col gap-1 font-medium">
              {[
                { href: '#home', label: 'Home' },
                { href: '#about', label: 'About' },
                { href: '#pac-card', label: 'PAC Card' },
                { href: '#gallery', label: 'Gallery' },
                { href: '#contact', label: 'Contact' },
              ].map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-3 rounded-lg hover:bg-slate-50 text-slate-700 hover:text-[#0A1F44] transition"
                >
                  {l.label}
                </a>
              ))}
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowResultModal(true);
                }}
                className="mt-2 py-3 bg-[#0A1F44] text-white text-sm font-semibold rounded-full"
              >
                Check Result
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ====== Hero Section ====== */}
      <section id="home" className="relative overflow-hidden bg-white">
        {/* Subtle navy blur decorations */}
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-[#0A1F44]/5 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] rounded-full bg-[#C8A24B]/10 blur-3xl pointer-events-none" />

        <div className="container mx-auto px-6 pt-16 pb-20 md:pt-24 md:pb-28 relative">
          <div className="grid md:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left content */}
            <AnimateOnView direction="left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0A1F44]/5 border border-[#0A1F44]/10 mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C8A24B]" />
                <span className="text-xs font-semibold text-[#0A1F44] tracking-wide uppercase">
                  Welcome to Luciana College
                </span>
              </div>

              <h1 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05] text-[#0A1F44]">
                The Positive Mind <br />
                <span className="relative inline-block">
                  <span className="relative z-10">Builder</span>
                  <span className="absolute bottom-1 left-0 w-full h-3 bg-[#C8A24B]/30 -z-0" />
                </span>
              </h1>

              <p className="mt-6 text-lg text-slate-600 max-w-lg leading-relaxed">
                Quality education, moral discipline, and modern digital learning — nurturing the
                next generation of leaders with excellence and integrity.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => setShowResultModal(true)}
                  className="group inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#0A1F44] text-white font-semibold rounded-full shadow-lg hover:shadow-xl hover:bg-[#0F2C5C] transition-all"
                >
                  📊 Check Result
                  <span className="group-hover:translate-x-1 transition-transform">→</span>
                </button>
                <a
                  href="#pac-card"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 border-2 border-[#0A1F44]/20 text-[#0A1F44] font-semibold rounded-full hover:bg-[#0A1F44] hover:text-white hover:border-[#0A1F44] transition-all"
                >
                  🎓 Get PAC Card
                </a>
              </div>

              <div className="mt-8 flex items-center gap-2 text-sm text-slate-500">
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>
                  Access codes are unique per student and expire after 90 days
                </span>
              </div>
            </AnimateOnView>

            {/* Right carousel */}
            <AnimateOnView direction="right">
              <div className="relative">
                <div className="absolute -inset-4 bg-gradient-to-tr from-[#0A1F44]/10 to-[#C8A24B]/10 rounded-3xl blur-2xl" />
                <div className="relative">
                  <ImageCarousel images={studentImages} />
                </div>

                {/* Floating accent card */}
                <div className="absolute -bottom-6 -left-6 hidden md:block bg-white rounded-2xl shadow-xl p-4 ring-1 ring-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#0A1F44] flex items-center justify-center text-white text-lg">
                      🎓
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#0A1F44]">150+ Graduates</div>
                      <div className="text-xs text-slate-500">Placed in top universities</div>
                    </div>
                  </div>
                </div>
              </div>
            </AnimateOnView>
          </div>
        </div>
      </section>

      {/* ====== Trust Bar ====== */}
      <section className="border-y border-slate-100 bg-slate-50/60">
        <div className="container mx-auto px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
            {[
              { value: '150+', label: 'Students enrolled', icon: '👥' },
              { value: '98%', label: 'Pass rate', icon: '📈' },
              { value: '20+', label: 'Expert teachers', icon: '👩‍🏫' },
              { value: '10+', label: 'Years of excellence', icon: '🏆' },
            ].map((stat, i) => (
              <AnimateOnView key={stat.label} direction="up" delay={i * 80}>
                <div className="text-center">
                  <div className="text-2xl mb-1">{stat.icon}</div>
                  <div className="text-2xl md:text-3xl font-black text-[#0A1F44]">{stat.value}</div>
                  <div className="text-xs md:text-sm text-slate-500 mt-1">{stat.label}</div>
                </div>
              </AnimateOnView>
            ))}
          </div>
        </div>
      </section>

      {/* ====== About ====== */}
      <section id="about" className="py-20 md:py-24 bg-white">
        <div className="container mx-auto px-6">
          <AnimateOnView direction="up">
            <div className="max-w-2xl mx-auto text-center mb-16">
              <div className="text-xs font-semibold tracking-widest text-[#C8A24B] uppercase mb-3">
                About the School
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-[#0A1F44] tracking-tight">
                Excellence in every facet of learning
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed">
                At Luciana College we combine a strong academic foundation with modern digital
                tools so that every child is prepared for a changing world.
              </p>
            </div>
          </AnimateOnView>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: '💻',
                title: 'Modern ICT Lab',
                text: 'Fully equipped computer centre with high-speed internet and modern software.',
              },
              {
                icon: '📱',
                title: 'Parent Portal',
                text: 'Real-time access to results, attendance, and school announcements.',
              },
              {
                icon: '🏆',
                title: 'Proven Excellence',
                text: 'Consistently top academic performance in national examinations.',
              },
            ].map((f, i) => (
              <AnimateOnView key={f.title} direction="up" delay={i * 100}>
                <div className="group relative h-full p-7 bg-white rounded-2xl border border-slate-200 hover:border-[#0A1F44]/20 hover:shadow-xl transition-all">
                  <div className="w-12 h-12 rounded-xl bg-[#0A1F44]/5 flex items-center justify-center text-2xl mb-4 group-hover:bg-[#0A1F44] transition-colors">
                    <span className="group-hover:scale-110 transition-transform">{f.icon}</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#0A1F44] mb-2">{f.title}</h3>
                  <p className="text-slate-600 text-sm leading-relaxed">{f.text}</p>
                  <div className="absolute bottom-0 left-0 w-0 h-1 bg-[#C8A24B] group-hover:w-full transition-all duration-500 rounded-b-2xl" />
                </div>
              </AnimateOnView>
            ))}
          </div>
        </div>
      </section>

      {/* ====== PAC Card Retrieval ====== */}
      <section
        id="pac-card"
        className="relative py-20 md:py-24 bg-[#0A1F44] overflow-hidden"
      >
        <div className="absolute inset-0 opacity-[0.06]">
          <div className="absolute top-10 left-10 w-64 h-64 rounded-full bg-white blur-3xl" />
          <div className="absolute bottom-10 right-10 w-80 h-80 rounded-full bg-[#C8A24B] blur-3xl" />
        </div>

        <div className="container mx-auto px-6 relative">
          <AnimateOnView direction="up">
            <div className="max-w-2xl mx-auto text-center mb-12">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C8A24B]" />
                <span className="text-xs font-semibold text-white/90 tracking-wider uppercase">
                  Parent Access
                </span>
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-white tracking-tight">
                Your Digital <span className="text-[#C8A24B]">PAC Card</span>
              </h2>
              <p className="mt-3 text-slate-300 max-w-xl mx-auto">
                Retrieve your child's Parent Access Code instantly. No WhatsApp wait — just enter
                the Student ID.
              </p>
            </div>
          </AnimateOnView>

          <AnimateOnView direction="up" delay={100}>
            <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-2xl p-6 md:p-10">
              <PACCardRetrieval />
            </div>
          </AnimateOnView>
        </div>
      </section>

      {/* ====== Gallery ====== */}
      <section id="gallery" className="py-20 md:py-24 bg-white">
        <div className="container mx-auto px-6">
          <AnimateOnView direction="up">
            <div className="max-w-2xl mx-auto text-center mb-14">
              <div className="text-xs font-semibold tracking-widest text-[#C8A24B] uppercase mb-3">
                Campus Life
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-[#0A1F44] tracking-tight">
                Moments from our community
              </h2>
            </div>
          </AnimateOnView>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {studentImages.map((img, idx) => (
              <AnimateOnView key={idx} direction="up" delay={idx * 80}>
                <div className="group relative rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all">
                  <img
                    src={img}
                    alt={`Gallery ${idx + 1}`}
                    className="w-full h-44 md:h-56 object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A1F44]/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </AnimateOnView>
            ))}
          </div>
        </div>
      </section>

      {/* ====== Contact ====== */}
      <section id="contact" className="py-20 md:py-24 bg-slate-50">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="grid md:grid-cols-2 gap-12 items-start">
            <AnimateOnView direction="left">
              <div>
                <div className="text-xs font-semibold tracking-widest text-[#C8A24B] uppercase mb-3">
                  Get in touch
                </div>
                <h2 className="text-3xl md:text-4xl font-black text-[#0A1F44] tracking-tight mb-4">
                  We'd love to hear from you
                </h2>
                <p className="text-slate-600 mb-8 leading-relaxed">
                  Fill in the form and our admissions team will reach out within 24 hours.
                </p>

                <div className="space-y-4">
                  {[
                    { icon: '📍', label: 'Address', value: '18/20, Saviour Street, Isashi Ojo, Lagos' },
                    { icon: '📞', label: 'Phone', value: '+234 8032809609' },
                    { icon: '✉️', label: 'Email', value: 'admin@luciana.com' },
                    { icon: '🕐', label: 'Office Hours', value: 'Mon–Fri, 8:00 AM – 4:00 PM' },
                  ].map((item) => (
                    <div key={item.label} className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white shadow-sm ring-1 ring-slate-200 flex items-center justify-center flex-shrink-0">
                        <span>{item.icon}</span>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          {item.label}
                        </div>
                        <div className="text-sm font-medium text-[#0A1F44] mt-0.5">
                          {item.value}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </AnimateOnView>

            <AnimateOnView direction="right">
              <form
                onSubmit={handleSubmit}
                className="space-y-4 bg-white p-6 md:p-8 rounded-2xl shadow-xl border border-slate-100"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">
                    Full Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="John Doe"
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A1F44]/20 focus:border-[#0A1F44] transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">
                    Email Address
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A1F44]/20 focus:border-[#0A1F44] transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">
                    Message
                  </label>
                  <textarea
                    name="message"
                    rows="4"
                    required
                    value={form.message}
                    onChange={handleChange}
                    placeholder="Your message..."
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A1F44]/20 focus:border-[#0A1F44] transition resize-none"
                  ></textarea>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">
                    Attach Document (optional)
                  </label>
                  <div
                    className={`drop-zone border-2 border-dashed border-slate-200 rounded-xl p-5 text-center cursor-pointer transition ${
                      dragOver ? 'drag-over' : 'hover:border-[#0A1F44]/40'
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
                        <span className="font-medium truncate max-w-[200px]">{file.name}</span>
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
                        <p className="font-medium text-sm">Drag & drop or click to browse</p>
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
                <button
                  type="submit"
                  className="w-full py-3.5 bg-[#0A1F44] hover:bg-[#0F2C5C] text-white font-semibold rounded-xl shadow-md hover:shadow-lg transition-all"
                >
                  Send Message
                </button>
                {uploadStatus && (
                  <p className="text-center text-sm text-emerald-600 font-medium animate-pulse">
                    {uploadStatus}
                  </p>
                )}
              </form>
            </AnimateOnView>
          </div>
        </div>
      </section>

      {/* ====== Footer ====== */}
      <footer className="bg-[#0A1F44] text-slate-300 py-14">
        <div className="container mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-10 mb-10">
            <div className="md:col-span-1">
              <div className="flex items-center gap-3 mb-4">
                <img
                  src={logo}
                  alt="Luciana College"
                  className="h-12 w-12 rounded-full ring-2 ring-white/20"
                />
                <div>
                  <div className="text-white font-black text-lg">LUCIANA</div>
                  <div className="text-[#C8A24B] text-xs tracking-widest">COLLEGE</div>
                </div>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                Shaping futures with excellence, integrity, and innovation since 1999.
              </p>
            </div>

            <div>
              <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
                Quick Links
              </h4>
              <ul className="space-y-2 text-sm">
                {['Home', 'About', 'PAC Card', 'Gallery', 'Contact'].map((l) => (
                  <li key={l}>
                    <a
                      href={`#${l.toLowerCase().replace(' ', '-')}`}
                      className="text-slate-400 hover:text-[#C8A24B] transition"
                    >
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
                Contact
              </h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>📍 18/20, Saviour Street, Isashi  Ojo, Lagos</li>
                <li>📞 +234 8032809609</li>
                <li>✉️ admin@luciana.com</li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
                Parent Portal
              </h4>
              <p className="text-sm text-slate-400 mb-4">
                Check your child's results instantly with the Parent Access Code.
              </p>
              <button
                onClick={() => setShowResultModal(true)}
                className="w-full py-3 bg-[#C8A24B] hover:bg-[#B8923E] text-[#0A1F44] font-semibold rounded-xl transition"
              >
                Check Result
              </button>
            </div>
          </div>

          <div className="border-t border-white/10 pt-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <p>© 2026 Luciana College. All rights reserved.</p>
            <p>Powered by Rinsbon|Embrace Technology</p>
          </div>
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