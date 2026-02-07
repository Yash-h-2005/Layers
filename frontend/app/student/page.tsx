'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { API_URL } from '@/config';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Camera, Beaker, Clock, ChevronRight, Bell, Trophy, ExternalLink, Briefcase, Calendar } from 'lucide-react'; 

export default function StudentDashboard() {
    const [student, setStudent] = useState<any>(null);
    const [courses, setCourses] = useState<any[]>([]);
    const [announcements, setAnnouncements] = useState<any[]>([]);
    const [labs, setLabs] = useState<any[]>([]);
    const [ciaMarks, setCiaMarks] = useState<any[]>([]);
    
    // --- State for Semester Result Links ---
    const [semResultLinks, setSemResultLinks] = useState<any[]>([]);
    
    const [activeTab, setActiveTab] = useState('courses');
    const [profilePic, setProfilePic] = useState<string | null>(null);
    const [loading, setLoading] = useState(true); 
    const router = useRouter();

    useEffect(() => {
        const token = localStorage.getItem('token');
        const role = localStorage.getItem('role');
        const userId = localStorage.getItem('user_id');

        if (!token || role !== 'Student') {
            router.push('/login');
            return;
        }

        const loadData = async () => {
            try {
                // 1. Fetch Profile (Targeted at app/api/student/[id]/route.ts)
                const studentRes = await axios.get(`${API_URL}/student/${userId}`);
                const studentData = studentRes.data;
                setStudent(studentData);
                
                if (studentData.profile_pic) {
                    setProfilePic(studentData.profile_pic);
                } else {
                    setProfilePic(`https://ui-avatars.com/api/?name=${studentData.name}&background=random`);
                }

                // 2. Fetch Targeted Announcements
                const annRes = await axios.get(`${API_URL}/announcements?student_id=${userId}`);
                
                // Filter logic to handle both General and Targeted Placement notices based on Year
                const filteredAnnouncements = annRes.data.filter((a: any) => {
                    if (a.type === 'Placement') {
                        return Number(a.target_year) === Number(studentData.year);
                    }
                    return true; // Show Global/General notices
                });
                setAnnouncements(filteredAnnouncements);

                // 3. Fetch CIA Marks & Derive lists
                const ciaRes = await axios.get(`${API_URL}/marks/cia?student_id=${userId}`);
                const allSubjects = ciaRes.data;
                setCiaMarks(allSubjects);
                
                const theoryList = allSubjects
                    .filter((m: any) => !m.subject.toLowerCase().includes('(lab)'))
                    .map((m: any) => ({ 
                        code: m.subject, 
                        title: "Course Content", 
                        credits: 3 
                    }));
                setCourses(theoryList);

                const labList = allSubjects
                    .filter((m: any) => m.subject.toLowerCase().includes('(lab)'))
                    .map((l: any) => ({ 
                        code: l.subject, 
                        title: "Practical Session", 
                        next_session: "Refer Timetable" 
                    }));
                setLabs(labList);

                // 4. Fetch Result Links from 'Global' materials
                const resultsRes = await axios.get(`${API_URL}/materials/Global`);
                const links = resultsRes.data.filter((m: any) => m.type === 'Result Link' || m.type === 'Result');
                setSemResultLinks(links);

            } catch (error) {
                console.error("Error fetching student dashboard data:", error);
            } finally {
                // This ensures the "Syncing..." screen disappears even if an API call fails
                setLoading(false);
            }
        };

        loadData();
    }, [router]);

    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            const userId = localStorage.getItem('user_id');
            if (!userId) return;

            setProfilePic(URL.createObjectURL(file));

            const formData = new FormData();
            formData.append('file', file);
            formData.append('roll_no', userId);

            try {
                const res = await axios.post(`${API_URL}/student/upload-photo`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                
                if (res.data && res.data.profile_pic) {
                    setProfilePic(res.data.profile_pic);
                    alert("Profile photo updated successfully!");
                }
            } catch (err: any) {
                console.error("Photo upload failed:", err.message);
                alert("Photo could not be saved to server.");
                setProfilePic(`https://ui-avatars.com/api/?name=${student.name}&background=random`);
            }
        }
    };

    const handleTabClick = (tab: string) => {
        if (tab === 'topper') {
            router.push('/student/topper');
        } else {
            setActiveTab(tab);
        }
    };

    const getCgpaStyle = (cgpa: number) => {
        if (cgpa >= 8.5) return "border-yellow-500 bg-yellow-50 text-yellow-700 shadow-[0_0_10px_rgba(234,179,8,0.3)]";
        if (cgpa >= 7.0) return "border-slate-400 bg-slate-50 text-slate-700";
        if (cgpa < 6.0) return "border-red-500 bg-red-50 text-red-700";
        return "border-blue-200 bg-blue-50 text-blue-700";
    };

    if (loading || !student) return <div className="min-h-screen flex items-center justify-center font-bold text-blue-900">Syncing Student Portal...</div>;

    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            <Navbar />
            <div className="container mx-auto px-4 py-8 flex-grow">
                <div className="flex justify-between items-center mb-8">
                    <h1 className="text-3xl font-bold text-blue-900 tracking-tight">Student Dashboard</h1>
                    <div className="flex gap-3 items-center">
                        <div className={`flex flex-col items-center px-4 py-1 border-2 rounded-xl transition-all duration-500 ${getCgpaStyle(student.cgpa || 0)}`}>
                            <span className="text-[8px] font-black uppercase tracking-tighter leading-none mb-0.5">Academic CGPA</span>
                            <span className="text-lg font-black leading-none">{Number(student.cgpa).toFixed(2) || '0.00'}</span>
                        </div>
                        <span className="bg-orange-100 text-orange-700 px-3 py-2 rounded-full font-bold text-xs border border-orange-200 uppercase h-fit">
                            Section {student.section || 'A'}
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div className="bg-white p-6 rounded-lg shadow-md md:col-span-1 h-fit border-t-4 border-orange-500">
                        <div className="flex flex-col items-center mb-6">
                            <div className="relative group w-32 h-32">
                                <img 
                                    src={profilePic || ""} 
                                    alt="Profile" 
                                    className="w-32 h-32 rounded-full object-cover border-4 border-gray-200 shadow-sm" 
                                />
                                <label className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-full opacity-0 group-hover:opacity-100 transition cursor-pointer text-white">
                                    <Camera size={24} />
                                    <input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
                                </label>
                            </div>
                        </div>

                        <h2 className="text-xl font-bold mb-4 border-b pb-2 text-center text-blue-900 uppercase tracking-tighter">Profile Info</h2>
                        <div className="space-y-4 text-gray-700 font-medium text-sm">
                            <p className="flex justify-between border-b pb-2"><span className="font-semibold text-gray-400">Name:</span><span>{student.name}</span></p>
                            <p className="flex justify-between border-b pb-2"><span className="font-semibold text-gray-400">Roll No:</span><span className="font-mono">{student.roll_no}</span></p>
                            <p className="flex justify-between border-b pb-2"><span className="font-semibold text-gray-400">Year:</span><span className="font-bold text-blue-900">{student.year || 'N/A'} Year</span></p>
                            <p className="flex justify-between border-b pb-2"><span className="font-semibold text-gray-400">Semester:</span><span>{student.semester}</span></p>
                            
                            <div className="pt-2">
                                <p className="font-semibold text-gray-500 mb-1 text-xs uppercase tracking-widest">Attendance</p>
                                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden border">
                                    <div 
                                        className={`h-3 rounded-full transition-all duration-1000 ${student.attendance_percentage < 75 ? 'bg-red-500' : 'bg-green-600'}`} 
                                        style={{ width: `${student.attendance_percentage}%` }}
                                    ></div>
                                </div>
                                <p className="text-right text-xs mt-1 font-bold">{student.attendance_percentage}%</p>
                            </div>
                        </div>
                    </div>

                    <div className="md:col-span-2 space-y-8">
                        {/* ACADEMIC NOTICE SECTION - Filtered to exclude Placements */}
                        <div className="bg-white p-6 rounded-lg shadow-md border-l-4 border-blue-900">
                            <h2 className="text-xl font-bold mb-4 text-blue-900 flex items-center gap-2">
                                <Bell className="text-orange-500" /> Academic Notices
                            </h2>
                            {announcements.filter(a => a.type !== 'Placement').length > 0 ? (
                                <ul className="space-y-3">
                                    {announcements.filter(a => a.type !== 'Placement').map((ann: any) => (
                                        <li key={ann.id} className="bg-blue-50/50 p-4 rounded border-l-2 border-blue-200">
                                            <div className="flex justify-between items-start">
                                                <h3 className="font-bold text-blue-900 text-sm">{ann.title}</h3>
                                                <span className="text-[9px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-black uppercase tracking-tighter">New</span>
                                            </div>
                                            <p className="text-sm text-gray-600 mt-2 leading-relaxed">{ann.content}</p>
                                        </li>
                                    ))}
                                </ul>
                            ) : <p className="text-gray-400 italic text-sm">No specific notices for your section yet.</p>}
                        </div>

                        <div className="bg-white p-6 rounded-lg shadow-md min-h-[500px]">
                            <div className="flex border-b mb-6 overflow-x-auto pb-1 no-scrollbar gap-2">
                                {['courses', 'labs', 'cia', 'results', 'placements', 'topper'].map((tab) => (
                                    <button
                                        key={tab}
                                        onClick={() => handleTabClick(tab)}
                                        className={`px-4 py-3 font-bold whitespace-nowrap transition border-b-4 uppercase text-[10px] tracking-widest ${activeTab === tab
                                                ? 'text-orange-600 border-orange-500 bg-orange-50/30'
                                                : 'text-gray-400 border-transparent hover:text-blue-900'
                                        }`}
                                    >
                                        {tab === 'cia' ? 'CIA Progress' : tab === 'results' ? 'Sem Results' : tab === 'topper' ? 'Toppers' : tab}
                                    </button>
                                ))}
                            </div>

                            {/* TAB CONTENT: COURSES */}
                            {activeTab === 'courses' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in duration-300">
                                    {courses.length > 0 ? courses.map((course: any) => (
                                        <div key={course.code} onClick={() => router.push(`/student/course/${course.code}`)} className="bg-white border border-gray-100 p-5 rounded-xl hover:shadow-lg transition border-t-4 border-t-blue-500 cursor-pointer group">
                                            <h4 className="font-bold text-gray-800 flex justify-between items-center text-md">{course.code} <ChevronRight size={16} className="text-blue-500" /></h4>
                                            <p className="text-xs text-gray-500 mt-1 font-medium">{course.title}</p>
                                            <div className="mt-4 text-[9px] text-blue-600 bg-blue-50 inline-block px-3 py-1 rounded font-bold uppercase tracking-widest">View Materials</div>
                                        </div>
                                    )) : <p className="text-center py-10 text-gray-400 italic text-sm col-span-2">No theory subjects found.</p>}
                                </div>
                            )}

                            {/* TAB CONTENT: LABS */}
                            {activeTab === 'labs' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in duration-300">
                                    {labs.length > 0 ? labs.map((lab: any) => (
                                        <div key={lab.code} onClick={() => router.push(`/student/lab/${lab.code}`)} className="p-5 border rounded-xl bg-teal-50/30 border-teal-100 cursor-pointer flex justify-between items-center group border-t-4 border-t-teal-500 hover:shadow-lg transition">
                                            <div className="flex items-center gap-4">
                                                <div className="bg-teal-100 p-3 rounded-lg text-teal-600 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                                                    <Beaker size={20} />
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-teal-900 text-sm uppercase">{lab.code.replace(' (Lab)', '')}</h4>
                                                    <p className="text-[10px] text-teal-700 uppercase font-bold tracking-tight">Practical Session</p>
                                                </div>
                                            </div>
                                            <ChevronRight className="text-teal-400" />
                                        </div>
                                    )) : <p className="text-center py-10 text-gray-400 italic text-sm col-span-2">No practical subjects found.</p>}
                                </div>
                            )}

                            {/* TAB CONTENT: CIA PROGRESS */}
                            {activeTab === 'cia' && (
                                <div className="overflow-x-auto border rounded-xl">
                                    <table className="w-full text-left">
                                        <thead className="bg-blue-900 text-white text-[9px] uppercase tracking-widest">
                                            <tr>
                                                <th className="p-4">Subject</th>
                                                <th className="p-4 text-center">CIA 1 (60)</th>
                                                <th className="p-4 text-center bg-blue-800">IA 1 (40)</th>
                                                <th className="p-4 text-center">CIA 2 (60)</th>
                                                <th className="p-4 text-center bg-blue-800">IA 2 (40)</th>
                                                <th className="p-4 text-center bg-orange-600">Total (200)</th>
                                            </tr>
                                        </thead>
                                        <tbody className="text-sm">
                                            {ciaMarks.map((m, i) => {
                                                const bestCIA1 = Math.max(Number(m.cia1 || 0), Number(m.cia1_retest || 0));
                                                const bestCIA2 = Math.max(Number(m.cia2 || 0), Number(m.cia2_retest || 0));
                                                const totalIA = Number(m.ia1_marks || 0) + Number(m.ia2_marks || 0);
                                                const grandTotal = bestCIA1 + bestCIA2 + totalIA;

                                                return (
                                                    <tr key={i} className="border-b hover:bg-gray-50">
                                                        <td className="p-4 font-bold text-blue-900">
                                                            {m.subject}
                                                            <p className="text-[8px] text-gray-400 font-normal uppercase mt-1">CIA: 60M | IA: 40M</p>
                                                        </td>
                                                        <td className="p-4 text-center font-medium">
                                                            {bestCIA1}
                                                            {Number(m.cia1_retest) > Number(m.cia1) && <span className="text-[8px] text-green-600 block">via Retest</span>}
                                                        </td>
                                                        <td className="p-4 text-center font-black text-blue-600 bg-blue-50/50">{m.ia1_marks || 0}</td>
                                                        <td className="p-4 text-center font-medium">
                                                            {bestCIA2}
                                                            {Number(m.cia2_retest) > Number(m.cia2) && <span className="text-[8px] text-green-600 block">via Retest</span>}
                                                        </td>
                                                        <td className="p-4 text-center font-black text-blue-600 bg-blue-50/50">{m.ia2_marks || 0}</td>
                                                        <td className="p-4 text-center font-bold bg-orange-50 text-orange-700">{grandTotal}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {/* TAB CONTENT: SEMESTER RESULTS */}
                            {activeTab === 'results' && (
                                <div className="space-y-4 animate-in fade-in duration-300">
                                    {semResultLinks.length > 0 ? (
                                        semResultLinks.map((link: any, index: number) => (
                                            <div key={index} className="p-6 border-2 border-dashed border-blue-200 rounded-xl bg-blue-50/30 flex flex-col sm:flex-row justify-between items-center gap-4 hover:border-blue-400 transition-colors group">
                                                <div className="text-center sm:text-left">
                                                    <h3 className="font-black text-blue-900 uppercase tracking-tight text-lg">{link.title}</h3>
                                                    <p className="text-[10px] text-gray-500 font-bold mt-1 uppercase tracking-widest">Official Portal Link</p>
                                                </div>
                                                <a 
                                                    href={link.file_link} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer" 
                                                    className="bg-blue-600 text-white px-8 py-3 rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-blue-700 transition shadow-md flex items-center gap-2 group-hover:scale-105"
                                                >
                                                    Check Results <ExternalLink size={14}/>
                                                </a>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center py-20 bg-gray-50 rounded-3xl">
                                            <Clock className="mx-auto text-gray-200 mb-4" size={50} />
                                            <p className="text-gray-400 font-black uppercase text-[10px] tracking-[0.2em]">Semester results are pending declaration.</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* NEW PLACEMENTS TAB - Dedicated Targeted Placement Content */}
                            {activeTab === 'placements' && (
                                <div className="space-y-4 animate-in fade-in duration-500">
                                    <h2 className="text-xl font-black text-blue-900 uppercase mb-6 flex items-center gap-2">
                                        <Briefcase className="text-orange-500" /> Targeted Placement Drives
                                    </h2>
                                    {announcements.filter(a => a.type === 'Placement').length > 0 ? (
                                        announcements.filter(a => a.type === 'Placement').map((ann: any) => (
                                            <div key={ann.id} className="p-6 border-l-8 border-orange-500 bg-white shadow-md rounded-r-xl border border-gray-100 hover:shadow-lg transition-all">
                                                <div className="flex justify-between items-start mb-2">
                                                    <h3 className="font-black text-blue-900 uppercase text-sm tracking-tight">{ann.title}</h3>
                                                    <span className="text-[9px] bg-orange-100 text-orange-700 px-2 py-0.5 rounded font-black uppercase tracking-widest flex items-center gap-1">
                                                        <Calendar size={10}/> {new Date(ann.created_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-600 mb-4 leading-relaxed font-medium">{ann.content}</p>
                                                
                                                {ann.external_link && (
                                                    <a 
                                                        href={ann.external_link} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer" 
                                                        className="inline-flex items-center gap-2 bg-blue-900 text-white px-5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-blue-800 transition-all shadow-sm"
                                                    >
                                                        Register Now <ExternalLink size={14} />
                                                    </a>
                                                )}
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center py-24 border-2 border-dashed rounded-3xl">
                                            <Briefcase className="mx-auto text-gray-200 mb-4" size={48} />
                                            <p className="text-gray-400 font-black uppercase text-[10px] tracking-[0.2em]">No placement drives for your year currently.</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
            <Footer />
        </div>
    );
}