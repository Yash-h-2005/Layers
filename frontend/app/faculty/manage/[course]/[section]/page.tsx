'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import { API_URL } from '@/config';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { 
    Save, FileUp, UserCheck, ArrowLeft, Search, Loader2, 
    Megaphone, BookOpen, FileText, ClipboardList, Beaker, Trash2,
    Youtube, PlayCircle, Table
} from 'lucide-react';

export default function SectionManagement() {
    const params = useParams();
    const router = useRouter();
    const courseCode = params.course as string;
    const sectionName = params.section || "A";

    const isLabCourse = courseCode.toLowerCase().includes('lab') || courseCode.startsWith('CS3402') || courseCode.startsWith('CS3403');

    // States
    const [students, setStudents] = useState<any[]>([]);
    const [filteredStudents, setFilteredStudents] = useState<any[]>([]);
    const [uploadedMaterials, setUploadedMaterials] = useState<any[]>([]); 
    const [searchQuery, setSearchQuery] = useState('');
    const [activeAction, setActiveAction] = useState('marks');
    const [isSaving, setIsSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    
    // NEW: Excel Upload States
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [targetEntity, setTargetEntity] = useState('cia1_marks');

    // Form States
    const [subAnn, setSubAnn] = useState({ title: '', content: '' });
    const [videoData, setVideoData] = useState({ title: '', url: '' });

    // --- 1. INITIAL FETCH ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await axios.get(`${API_URL}/marks/section?course_code=${courseCode}`);
                setStudents(res.data);
                setFilteredStudents(res.data);
            } catch (error) {
                console.error("Error fetching students", error);
            }
        };
        fetchData();
        fetchMaterials();
    }, [courseCode]);

    // --- 2. MATERIALS FETCH LOGIC ---
    const fetchMaterials = async () => {
        try {
            const res = await axios.get(`${API_URL}/materials/${courseCode}`);
            setUploadedMaterials(res.data);
        } catch (e) {
            console.error("Error loading files");
        }
    };

    // --- 3. EXCEL PRE-PROCESS LOGIC ---
    const handlePreProcessExcel = async () => {
        if (!selectedFile) { alert("Please select an Excel/CSV file first."); return; }
        
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('target_course', courseCode);
        formData.append('mark_type', targetEntity);

        setUploading(true);
        try {
            const res = await axios.post(`${API_URL}/faculty/preprocess-marks`, formData);
            const cleanedData = res.data; // Array of { vh_no, marks }

            // Map preprocessed marks to the student state using VH NO matching
            const updatedStudents = students.map(stu => {
                const match = cleanedData.find((d: any) => d.vh_no === stu.roll_no);
                return match ? { ...stu, [targetEntity]: match.marks } : stu;
            });

            setStudents(updatedStudents);
            alert(`✅ Pre-processed ${cleanedData.length} records. Check the table below.`);
        } catch (error) {
            alert("Pre-processing failed. Check file format.");
        } finally {
            setUploading(false);
        }
    };

    // --- 4. BEST-OF CALCULATION LOGIC ---
    const calculateTotal = (s: any) => {
        const bestCIA1 = Math.max(Number(s.cia1_marks || 0), Number(s.cia1_retest || 0));
        const bestCIA2 = Math.max(Number(s.cia2_marks || 0), Number(s.cia2_retest || 0));
        return bestCIA1 + bestCIA2 + Number(s.ia1_marks || 0) + Number(s.ia2_marks || 0);
    };

    // --- 5. SEARCH LOGIC ---
    useEffect(() => {
        const filtered = students.filter(s =>
            s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            s.roll_no.includes(searchQuery) // Matches VH NO stored in roll_no
        );
        setFilteredStudents(filtered);
    }, [searchQuery, students]);

    const handleMarkChange = (roll_no: string, field: string, value: string) => {
        const updated = students.map(s => s.roll_no === roll_no ? { ...s, [field]: value } : s);
        setStudents(updated);
    };

    // --- 6. SAVE DATA ---
    const handleSaveMarks = async () => {
        setIsSaving(true);
        try {
            const savePromises = students.map(student =>
                axios.post(`${API_URL}/marks/sync`, {
                    student_roll_no: student.roll_no,
                    course_code: courseCode,
                    cia1_marks: Number(student.cia1_marks),
                    cia1_retest: Number(student.cia1_retest),
                    ia1_marks: Number(student.ia1_marks),
                    cia2_marks: Number(student.cia2_marks),
                    cia2_retest: Number(student.cia2_retest),
                    ia2_marks: Number(student.ia2_marks),
                    subject_attendance: Number(student.subject_attendance)
                })
            );
            await Promise.all(savePromises);
            alert(`✅ Success! Internal marks synced.`);
        } catch (error) {
            alert("Failed to sync data.");
        } finally {
            setIsSaving(false);
        }
    };

    // Other handlers (handleFileUpload, handleDelete, handleVideoPost, etc.) remain as per your logic
    const handleFileUpload = async (type: string, titleId: string, fileInputId: string) => {
        const titleInput = document.getElementById(titleId) as HTMLInputElement;
        const fileInput = document.getElementById(fileInputId) as HTMLInputElement;
        const userId = localStorage.getItem('user_id');
        if (!titleInput?.value || !fileInput?.files?.[0]) { alert("Required!"); return; }
        const formData = new FormData();
        formData.append('file', fileInput.files[0]); 
        formData.append('course_code', courseCode);
        formData.append('type', type);
        formData.append('title', titleInput.value);
        formData.append('posted_by', userId!);
        setUploading(true);
        try {
            await axios.post(`${API_URL}/materials`, formData);
            alert(`📁 ${type} uploaded!`);
            fetchMaterials();
        } catch (error) { alert("Upload failed."); } finally { setUploading(false); }
    };

    const handleVideoPost = async (e: React.FormEvent) => {
        e.preventDefault();
        const userId = localStorage.getItem('user_id');
        if (!videoData.title || !videoData.url) { alert("Required!"); return; }
        const formData = new FormData();
        formData.append('course_code', courseCode);
        formData.append('type', 'YouTube Video');
        formData.append('title', videoData.title);
        formData.append('url', videoData.url);
        formData.append('posted_by', userId!);
        setUploading(true);
        try {
            await axios.post(`${API_URL}/materials`, formData);
            alert("🎬 Shared!");
            setVideoData({ title: '', url: '' });
            fetchMaterials();
        } catch (error) { alert("Failed."); } finally { setUploading(false); }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("⚠️ Delete?")) return;
        try { await axios.delete(`${API_URL}/materials/${id}`); fetchMaterials(); } catch (e) { alert("Failed"); }
    };

    const handlePostSubAnnouncement = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await axios.post(`${API_URL}/announcements`, {
                title: subAnn.title, content: subAnn.content,
                type: "Subject", course_code: courseCode, posted_by: localStorage.getItem('user_id') 
            });
            alert(`📢 Posted!`);
            setSubAnn({ title: '', content: '' });
        } catch (e) { alert("Failed"); }
    };

    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            <Navbar />
            <div className="container mx-auto px-4 py-8 flex-grow">

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                    <div>
                        <button onClick={() => router.back()} className="flex items-center gap-2 text-blue-900 font-bold hover:underline mb-2">
                            <ArrowLeft size={18} /> Back
                        </button>
                        <h1 className={`text-3xl font-black uppercase ${isLabCourse ? 'text-purple-700' : 'text-blue-900'}`}>
                            {courseCode} Management
                        </h1>
                        <p className="text-gray-500 font-bold text-xs uppercase tracking-widest">Section {sectionName}</p>
                    </div>

                    <div className="flex gap-2">
                        <button onClick={() => setActiveAction('marks')} className={`px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition ${activeAction === 'marks' ? 'bg-blue-900 text-white shadow-lg' : 'bg-white border text-gray-600'}`}>
                            <UserCheck size={18} /> Internal Marks
                        </button>
                        <button onClick={() => setActiveAction('uploads')} className={`px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition ${activeAction === 'uploads' ? 'bg-blue-900 text-white shadow-lg' : 'bg-white border text-gray-600'}`}>
                            <FileUp size={18} /> Materials
                        </button>
                    </div>
                </div>

                {/* TAB 1: MARKS TABLE */}
                {activeAction === 'marks' && (
                    <div className="space-y-4">
                        {/* BULK UPLOAD CONTROLS */}
                        <div className="bg-blue-50 p-6 rounded-xl border border-blue-200 flex flex-wrap items-center gap-6">
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-blue-900 uppercase">1. Select Target</label>
                                <select className="border rounded p-2 text-sm outline-none font-bold" value={targetEntity} onChange={(e) => setTargetEntity(e.target.value)}>
                                    <option value="cia1_marks">CIA 1</option>
                                    <option value="cia1_retest">CIA 1 Retest</option>
                                    <option value="ia1_marks">IA 1</option>
                                    <option value="cia2_marks">CIA 2</option>
                                    <option value="cia2_retest">CIA 2 Retest</option>
                                    <option value="ia2_marks">IA 2</option>
                                </select>
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-blue-900 uppercase">2. Upload Excel</label>
                                <input type="file" className="text-sm" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} />
                            </div>
                            <button onClick={handlePreProcessExcel} disabled={uploading} className="bg-blue-900 text-white px-6 py-2 rounded-lg font-bold mt-4 flex items-center gap-2">
                                {uploading ? <Loader2 className="animate-spin" size={18} /> : <Table size={18} />} Pre-process Data
                            </button>
                        </div>

                        <div className="bg-white rounded-xl shadow-md border overflow-hidden">
                            <div className="p-4 bg-gray-50 border-b flex flex-col sm:flex-row justify-between gap-4">
                                <div className="relative w-full sm:w-72">
                                    <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
                                    <input type="text" placeholder="Search VH NO..." className="pl-10 pr-4 py-2 w-full border rounded-lg outline-none" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                                </div>
                                <button onClick={handleSaveMarks} disabled={isSaving} className="bg-green-600 text-white px-6 py-2 rounded-lg font-bold flex items-center justify-center gap-2">
                                    {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} Save All Changes
                                </button>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className={`text-white text-[10px] uppercase tracking-wider font-bold ${isLabCourse ? 'bg-purple-700' : 'bg-blue-900'}`}>
                                        <tr>
                                            <th className="p-4">VH NO</th>
                                            <th className="p-4">Name</th>
                                            {!isLabCourse && (
                                                <>
                                                    <th className="p-4 text-center">CIA 1</th>
                                                    <th className="p-4 text-center bg-blue-800">C1 Retest</th>
                                                    <th className="p-4 text-center">IA 1</th>
                                                    <th className="p-4 text-center">CIA 2</th>
                                                    <th className="p-4 text-center bg-blue-800">C2 Retest</th>
                                                    <th className="p-4 text-center">IA 2</th>
                                                    <th className="p-4 text-center bg-green-700">Total</th>
                                                </>
                                            )}
                                            <th className="p-4 text-center">Att %</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredStudents.map((stu) => (
                                            <tr key={stu.roll_no} className="hover:bg-blue-50 border-b transition text-sm">
                                                <td className="p-4 font-bold text-gray-700">{stu.roll_no}</td>
                                                <td className="p-4 text-gray-800 font-medium">{stu.name}</td>
                                                {!isLabCourse && (
                                                    <>
                                                        <td className="p-4 text-center">
                                                            <input type="number" value={stu.cia1_marks} onChange={(e) => handleMarkChange(stu.roll_no, 'cia1_marks', e.target.value)} className="w-12 border rounded p-1 text-center font-bold" />
                                                        </td>
                                                        <td className="p-4 text-center bg-gray-50/50">
                                                            <input type="number" value={stu.cia1_retest} onChange={(e) => handleMarkChange(stu.roll_no, 'cia1_retest', e.target.value)} className="w-12 border rounded p-1 text-center font-bold" />
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            <input type="number" value={stu.ia1_marks} onChange={(e) => handleMarkChange(stu.roll_no, 'ia1_marks', e.target.value)} className="w-12 border rounded p-1 text-center font-bold text-blue-600" />
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            <input type="number" value={stu.cia2_marks} onChange={(e) => handleMarkChange(stu.roll_no, 'cia2_marks', e.target.value)} className="w-12 border rounded p-1 text-center font-bold" />
                                                        </td>
                                                        <td className="p-4 text-center bg-gray-50/50">
                                                            <input type="number" value={stu.cia2_retest} onChange={(e) => handleMarkChange(stu.roll_no, 'cia2_retest', e.target.value)} className="w-12 border rounded p-1 text-center font-bold" />
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            <input type="number" value={stu.ia2_marks} onChange={(e) => handleMarkChange(stu.roll_no, 'ia2_marks', e.target.value)} className="w-12 border rounded p-1 text-center font-bold text-blue-600" />
                                                        </td>
                                                        <td className="p-4 text-center font-black text-green-700 bg-green-50">
                                                            {calculateTotal(stu)}
                                                        </td>
                                                    </>
                                                )}
                                                <td className="p-4 text-center">
                                                    <input type="number" value={stu.subject_attendance} onChange={(e) => handleMarkChange(stu.roll_no, 'subject_attendance', e.target.value)} className="w-12 border rounded p-1 text-center font-bold" />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: UPLOADS & DELETE (Content unchanged as per your logic) */}
                {activeAction === 'uploads' && (
                    <div className="space-y-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {isLabCourse ? (
                                <div className="bg-white p-6 rounded-xl shadow-md border-t-4 border-purple-600">
                                    <div className="flex items-center gap-2 mb-4"><Beaker size={20} /><h3 className="font-bold">Lab Manuals</h3></div>
                                    <input type="text" id="lab-title" placeholder="Manual Name..." className="w-full border p-2 rounded mb-3 text-sm" />
                                    <input type="file" id="lab-file" className="text-xs mb-4 w-full" />
                                    <button onClick={() => handleFileUpload('Lab Manual', 'lab-title', 'lab-file')} className="w-full bg-purple-600 text-white py-2 rounded font-bold">Upload</button>
                                </div>
                            ) : (
                                <>
                                    <div className="bg-white p-6 rounded-xl shadow-md border-t-4 border-blue-900">
                                        <div className="flex items-center gap-2 mb-4"><BookOpen size={20} /><h3 className="font-bold">Lecture Notes</h3></div>
                                        <input type="text" id="notes-title" placeholder="Topic..." className="w-full border p-2 rounded mb-3 text-sm" />
                                        <input type="file" id="notes-file" className="text-xs mb-4 w-full" />
                                        <button onClick={() => handleFileUpload('Lecture Notes', 'notes-title', 'notes-file')} className="w-full bg-blue-900 text-white py-2 rounded font-bold">Upload</button>
                                    </div>
                                    <div className="bg-white p-6 rounded-xl shadow-md border-t-4 border-teal-600">
                                        <div className="flex items-center gap-2 mb-4"><FileText size={20} /><h3 className="font-bold">Question Bank</h3></div>
                                        <input type="text" id="qb-title" placeholder="Title..." className="w-full border p-2 rounded mb-3 text-sm" />
                                        <input type="file" id="qb-file" className="text-xs mb-4 w-full" />
                                        <button onClick={() => handleFileUpload('Question Bank', 'qb-title', 'qb-file')} className="w-full bg-teal-600 text-white py-2 rounded font-bold">Upload</button>
                                    </div>
                                    <div className="bg-white p-6 rounded-xl shadow-md border-t-4 border-orange-500">
                                        <div className="flex items-center gap-2 mb-4"><ClipboardList size={20} /><h3 className="font-bold">Assignments</h3></div>
                                        <input type="text" id="assign-title" placeholder="Title..." className="w-full border p-2 rounded mb-3 text-sm" />
                                        <input type="file" id="assign-file" className="text-xs mb-4 w-full" />
                                        <button onClick={() => handleFileUpload('Assignment', 'assign-title', 'assign-file')} className="w-full bg-orange-500 text-white py-2 rounded font-bold">Post</button>
                                    </div>
                                    <div className="bg-white p-6 rounded-xl shadow-md border-t-4 border-red-600">
                                        <div className="flex items-center gap-2 mb-4"><Youtube size={20} /><h3 className="font-bold">YouTube Videos</h3></div>
                                        <input type="text" placeholder="Title..." className="w-full border p-2 rounded mb-3 text-sm" value={videoData.title} onChange={(e) => setVideoData({...videoData, title: e.target.value})} />
                                        <input type="text" placeholder="URL..." className="w-full border p-2 rounded mb-3 text-sm" value={videoData.url} onChange={(e) => setVideoData({...videoData, url: e.target.value})} />
                                        <button onClick={handleVideoPost} className="w-full bg-red-600 text-white py-2 rounded font-bold flex items-center justify-center gap-2">
                                            <PlayCircle size={16}/> Share
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="bg-white rounded-xl shadow-lg border overflow-hidden">
                            <div className="p-4 bg-gray-50 border-b flex items-center gap-2">
                                <Trash2 size={18} className="text-red-600" />
                                <h3 className="font-bold text-xs uppercase tracking-widest">Manage Uploads</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-gray-100 uppercase text-[10px] font-bold text-gray-500 border-b">
                                        <tr><th className="p-4">Title</th><th className="p-4">Type</th><th className="p-4 text-center">Action</th></tr>
                                    </thead>
                                    <tbody>
                                        {uploadedMaterials.map((m) => (
                                            <tr key={m.id} className="border-b">
                                                <td className="p-4 font-bold">{m.title}</td>
                                                <td className="p-4"><span className="text-[10px] px-2 py-1 rounded font-bold uppercase bg-gray-200">{m.type}</span></td>
                                                <td className="p-4 text-center">
                                                    <button onClick={() => handleDelete(m.id)} className="text-red-500 hover:bg-red-50 p-2 rounded-full"><Trash2 size={18} /></button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-xl shadow-md border-l-4 border-blue-900">
                            <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><Megaphone className="text-orange-500" /> Post Notice</h2>
                            <form onSubmit={handlePostSubAnnouncement} className="space-y-4">
                                <input className="w-full p-3 border rounded" placeholder="Title..." value={subAnn.title} onChange={(e) => setSubAnn({ ...subAnn, title: e.target.value })} required />
                                <textarea className="w-full p-3 border rounded h-28" placeholder="Details..." value={subAnn.content} onChange={(e) => setSubAnn({ ...subAnn, content: e.target.value })} required />
                                <button type="submit" className="bg-blue-900 text-white px-8 py-2 rounded-lg font-bold">Broadcast</button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
            <Footer />
        </div>
    );
}