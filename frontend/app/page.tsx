'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { API_URL } from '@/config';
import axios from 'axios';
import peekImage from "@/public/peek.jpg";


interface Announcement {
  id: number;
  title: string;
  content: string;
  type: string;
}

interface Company {
  id: number;
  name: string;
  logo_url: string;
}

interface PlacedStudent {
  id: number;
  name: string;
  dept: string;
  lpa: number;
  company_name: string;
  photo_url: string;
}

const heroImages = [
  '/college-bg-1.jpg',
  '/college-bg-2.jpg',
  '/college-bg-3.jpg',
];

export default function Home() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [placements, setPlacements] = useState<PlacedStudent[]>([]);
  const [currentBg, setCurrentBg] = useState(0);

  // 🔹 Background slideshow
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBg((prev) => (prev + 1) % heroImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // 🔹 Shiny wave effects
  useEffect(() => {
    const move = (e: MouseEvent) => {
      const heroGlass = document.getElementById("hero-glass");
      const heroLight = document.getElementById("hero-light");
      const aboutCard = document.getElementById('about-card');
      const aboutLight = document.getElementById('about-light');

      if (heroGlass && heroLight) {
        const rect = heroGlass.getBoundingClientRect();
        heroLight.style.setProperty("--x", `${e.clientX - rect.left}px`);
        heroLight.style.setProperty("--y", `${e.clientY - rect.top}px`);
      }

      if (aboutCard && aboutLight) {
        const rect = aboutCard.getBoundingClientRect();
        aboutLight.style.setProperty('--x', `${e.clientX - rect.left}px`);
        aboutLight.style.setProperty('--y', `${e.clientY - rect.top}px`);
      }
    };

    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);

  // 🔹 Fetch Data (Announcements, Companies, Placements)
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [annRes, compRes, placeRes] = await Promise.all([
          axios.get(`${API_URL}/announcements?type=Global`),
          axios.get(`${API_URL}/companies`),
          axios.get(`${API_URL}/placed-students`)
        ]);
        setAnnouncements(annRes.data);
        setCompanies(compRes.data);
        setPlacements(placeRes.data);
      } catch (error) {
        console.error("Failed to fetch data", error);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Navbar />

      <main className="flex-grow">

        {/* 🔹 HERO SECTION */}
        <section className="relative text-white py-24 overflow-hidden">
          {heroImages.map((img, index) => (
            <div
              key={img}
              className={`absolute inset-0 bg-cover bg-center transition-opacity duration-1000 ${
                index === currentBg ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ backgroundImage: `url('${img}')` }}
            />
          ))}
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-transparent via-orange-500 to-transparent z-10"></div>
          <div className="absolute top-0 left-0 right-0 h-40 bg-gradient-to-b from-orange-400/60 via-orange-400/40 to-transparent"></div>
          <div className="absolute inset-0 bg-gradient-to-r from-blue-900/30 to-blue-700/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-blue-900/30 to-blue-700/30 overflow-hidden">
            <div className="absolute top-0 left-[-50%] w-[250%] h-full bg-white/40 blur-2xl transform rotate-[25deg] animate-shine"></div>
          </div>
          <div id="hero-glass" className="absolute inset-0 pointer-events-none">
            <div id="hero-light" />
          </div>

          <div className="relative container mx-auto px-4 text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 drop-shadow-lg">Vel Tech High Tech</h1>
            <p className="text-xl md:text-2xl mb-8 font-light drop-shadow-md">Dr. Rangarajan Dr. Sakunthala Engineering College</p>
            <Link href="/login">
              <button className="bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-8 rounded-full transition duration-300 shadow-lg hover:shadow-xl transform hover:-translate-y-1">
                Department of Artificial Intelligence & Data Science
              </button>
            </Link>
          </div>
          {/* Border below hero section */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-orange-500 to-transparent"></div>
        </section>

        {/* 🔹 COMPANY PLACEMENT LOGOS */}
<section className="relative py-6 border-b-4 border-orange-500 overflow-hidden">
  <div className="marquee-wrapper py-4">
    <div className="animate-marquee flex items-center gap-16 px-6 relative z-10">
      {[...companies, ...companies, ...companies, ...companies].map((company, index) => (
        <div key={index} className="flex items-center gap-4 min-w-max group">
          <img
            src={company.logo_url}
            alt={company.name}
            className="company-logo h-10 w-auto object-contain cursor-pointer"
          />
          <span className="text-xs font-bold text-orange-900 uppercase tracking-widest transition group-hover:text-orange-600">
            {company.name}
          </span>
        </div>
      ))}
    </div>
  </div>
</section>


        {/* 🔹 PLACED STUDENTS MARQUEE */}
<section className="py-16 overflow-hidden border-b relative">
  <div className="container mx-auto px-4 mb-10 text-center">
    <h2 className="text-3xl font-bold text-blue-900">Our Placed Students</h2>
    <div className="w-20 h-1 bg-orange-500 mx-auto mt-2 rounded-full"></div>
  </div>

  <div className="marquee-wrapper py-6">
    <div className="animate-marquee flex gap-8 px-6">
      {[...placements, ...placements].map((student, index) => (
        <div key={index} className="relative z-10 min-w-[320px] bg-white/90 backdrop-blur border border-orange-200 p-4 rounded-xl shadow-sm flex items-center gap-4 hover:border-orange-400 transition">
          <img src={student.photo_url} alt={student.name} className="w-16 h-16 rounded-lg object-cover border-2 border-orange-100 shadow-sm" />
          <div className="flex flex-col">
            <h4 className="font-bold text-gray-900 leading-tight">{student.name}</h4>
            <p className="text-[10px] text-orange-700 font-semibold uppercase">{student.dept}</p>
            <p className="text-xs text-gray-500 mt-1">
              Placed at <span className="font-bold text-gray-700">{student.company_name}</span>
            </p>
            <div className="mt-1.5 self-start bg-orange-100 text-orange-700 px-2 py-0.5 rounded-md text-[10px] font-bold border border-orange-200">
              {student.lpa} LPA
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
</section>

        {/* 🔹 ANNOUNCEMENTS */}
        <section className="py-20 bg-white relative">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-orange-500 to-transparent"></div>
          <div className="container mx-auto px-4">
            <h2 className="text-4xl font-bold text-center mb-14 text-blue-900 relative">
              Department News
              <div className="absolute -bottom-3 left-1/2 transform -translate-x-1/2 w-24 h-1 bg-gradient-to-r from-orange-400 via-orange-500 to-orange-400 rounded-full"></div>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
              {announcements.length > 0 ? announcements.map((ann) => (
                <div key={ann.id} className="group relative bg-gray-50 p-8 rounded-3xl border-2 border-transparent shadow-md transition-all duration-500 hover:scale-105 hover:border-orange-400">
                  <div className="absolute -inset-0.5 rounded-3xl bg-gradient-to-r from-orange-400 to-orange-600 opacity-0 group-hover:opacity-100 transition duration-500 blur-sm -z-10" />
                  <h3 className="relative font-bold text-xl mb-3 text-gray-900">{ann.title}</h3>
                  <p className="relative text-gray-700 leading-relaxed">{ann.content}</p>
                </div>
              )) : (
                <div className="col-span-3 text-center text-gray-500">No announcements at the moment.</div>
              )}
            </div>
          </div>
        </section>

        {/* 🔹 ABOUT SECTION */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div id="about-card" className="relative bg-gray-200/70 backdrop-blur-xl p-10 rounded-2xl shadow-xl">
              <div id="about-light" className="pointer-events-none absolute inset-0 rounded-2xl" style={{ background: `radial-gradient(circle at var(--x, 50%) var(--y, 50%), rgba(139, 139, 139, 0.92) 0%, transparent 80%)`, mixBlendMode: "overlay" }} />
              <h2 className="text-3xl font-bold text-center mb-8 text-blue-900 relative z-10">About Our College</h2>
              <p className="text-gray-700 max-w-4xl mx-auto text-center leading-relaxed relative z-10">Vel Tech High Tech Dr.Rangarajan Dr.Sakunthala Engineering College established in the year 2002...</p>
              <div className="flex justify-center mt-8 relative z-10">
                <img src={peekImage.src} alt="College View" className="rounded-lg shadow-lg max-w-full h-auto transform transition-transform duration-500 hover:scale-105" />
              </div>
            </div>
          </div>
        </section>

      </main>
      <Footer />
    </div>
  );
}