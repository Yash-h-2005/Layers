'use client';
import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { API_URL } from '@/config';
import { supabase } from '@/lib/supabase';
import { toBlob } from 'html-to-image';
import jsPDF from 'jspdf';
import { Trash2 } from 'lucide-react';

type UnitProgress = { status: string; start: string; end: string; };
type SectionData = {
  unit_progress: Record<string, UnitProgress>;
  coverage_checklist: Record<string, boolean[]>;
};

type SubjectBlock = {
  id: string;
  semester: string;
  academicYear: string;
  courseCode: string;
  courseTitle: string;
  activeSections: string[];
  sectionData: Record<string, SectionData>;
};

export default function ProgressPage() {
  const [faculty, setFaculty] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(true);

  const [subjects, setSubjects] = useState<SubjectBlock[]>([
    {
      id: Math.random().toString(),
      semester: '', academicYear: '', courseCode: '', courseTitle: '',
      activeSections: [],
      sectionData: {}
    }
  ]);

  const [hodRemarks, setHodRemarks] = useState('');
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const userId = localStorage.getItem('user_id');
    if (!userId) {
      setLoading(false);
      return;
    }

    const init = async () => {
      try {
        // 1. Fetch current Faculty Profile from your API
        const res = await axios.get(`${API_URL}/faculty/${userId}`);
        const facultyData = res.data;

        if (!facultyData) {
          console.error("Faculty profile not found in database");
          setLoading(false);
          return;
        }

        setFaculty(facultyData);

        // 2. Fetch ONLY this specific faculty's saved data from Supabase
        const { data: savedData, error: fetchError } = await supabase
          .from('faculty_progress')
          .select('*')
          .eq('staff_no', facultyData.staff_no);

        if (fetchError) {
          console.error("Supabase fetch error:", fetchError);
          // Don't throw error here, just continue as a "New User"
        }

        // 3. Populate form IF data exists. IF NOT, keep the default empty subject block.
        if (savedData && savedData.length > 0) {
          const groupedSubjects: Record<string, SubjectBlock> = {};

          savedData.forEach((record: any) => {
            const key = record.course_code;
            if (!groupedSubjects[key]) {
              groupedSubjects[key] = {
                id: Math.random().toString(),
                semester: record.semester || '',
                academicYear: record.academic_year || '',
                courseCode: record.course_code || '',
                courseTitle: record.course_title || '',
                activeSections: [],
                sectionData: {}
              };
            }
            if (!groupedSubjects[key].activeSections.includes(record.section)) {
              groupedSubjects[key].activeSections.push(record.section);
            }
            groupedSubjects[key].sectionData[record.section] = {
              unit_progress: record.unit_progress,
              coverage_checklist: record.coverage_checklist
            };
            if (record.hod_remarks) setHodRemarks(record.hod_remarks);
          });

          setSubjects(Object.values(groupedSubjects));
          setIsEditing(false); // Lock only if they have existing data
        } else {
          // NEW FACULTY: Keep the default blank state and allow editing immediately
          setIsEditing(true);
          console.log("New faculty detected. Starting with fresh form.");
        }
      } catch (err) {
        console.error("Initialization failed details:", err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const addNewSubject = () => {
    if (!isEditing) return;
    setSubjects([...subjects, {
      id: Math.random().toString(),
      semester: '', academicYear: '', courseCode: '', courseTitle: '',
      activeSections: [],
      sectionData: {}
    }]);
  };

  const handleSectionSelect = (subjectIndex: number, section: string) => {
    if (!isEditing) return;
    const updatedSubjects = [...subjects];
    const targetSub = updatedSubjects[subjectIndex];

    if (targetSub.activeSections.includes(section)) return;

    targetSub.activeSections.push(section);
    targetSub.sectionData[section] = {
      unit_progress: {
        'Unit-1': { status: '', start: '', end: '' },
        'Unit-2': { status: '', start: '', end: '' },
        'Unit-3': { status: '', start: '', end: '' },
        'Unit-4': { status: '', start: '', end: '' },
        'Unit-5': { status: '', start: '', end: '' },
      },
      coverage_checklist: {
        'Notes': [false, false, false, false, false],
        'Question Bank': [false, false, false, false, false],
        'Assignment': [false, false, false, false, false],
        'Videos': [false, false, false, false, false],
        'YouTube Link': [false, false, false, false, false],
      }
    };
    setSubjects(updatedSubjects);
  };

  // UPDATED: This now removes from State AND Database
  const removeSection = async (subjectIndex: number, sectionToRemove: string) => {
    if (!isEditing) return;
    if (!confirm(`Are you sure you want to delete Section ${sectionToRemove}?`)) return;

    const targetCourse = subjects[subjectIndex].courseCode;

    try {
      // 1. Delete from Supabase so it doesn't return on refresh
      const { error } = await supabase
        .from('faculty_progress')
        .delete()
        .eq('staff_no', faculty.staff_no)
        .eq('course_code', targetCourse)
        .eq('section', sectionToRemove);

      if (error) throw error;

      // 2. Update UI State
      const updatedSubjects = [...subjects];
      updatedSubjects[subjectIndex].activeSections = updatedSubjects[subjectIndex].activeSections.filter(s => s !== sectionToRemove);
      delete updatedSubjects[subjectIndex].sectionData[sectionToRemove];
      setSubjects(updatedSubjects);

      alert(`Section ${sectionToRemove} removed successfully.`);
    } catch (err) {
      console.error("Delete failed", err);
      alert("Failed to delete section from database.");
    }
  };

  const handleSaveDataOnly = async () => {
    if (!faculty) return alert("Faculty not loaded");
    try {
      for (const sub of subjects) {
        for (const sec of sub.activeSections) {
          const payload = {
            staff_no: faculty.staff_no,
            faculty_name: faculty.name,
            course_code: sub.courseCode,
            course_title: sub.courseTitle,
            semester: sub.semester,
            academic_year: sub.academicYear,
            section: sec,
            unit_progress: sub.sectionData[sec].unit_progress,
            coverage_checklist: sub.sectionData[sec].coverage_checklist,
            hod_remarks: hodRemarks
          };
          await supabase.from('faculty_progress').upsert(payload, { onConflict: 'staff_no,course_code,section' });
        }
      }
      setIsEditing(false);
      alert('Your details have been saved and locked.');
    } catch (err) {
      console.error(err);
      alert('Error saving data');
    }
  };

  const generateAndUploadFullPDF = async () => {
    // NEW CHECK: Prevent generation if in edit mode
    if (isEditing) {
      alert("Please click 'Save All Data' first to lock your changes before generating the PDF.");
      return;
    }

    if (!reportRef.current || !faculty) return;
    // ... rest of your existing function code ...
    if (!reportRef.current || !faculty) return;
    try {
      const width = 1100;
      const height = reportRef.current.scrollHeight;
      const imageBlob = await toBlob(reportRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        width: width,
        height: height,
        style: { transform: 'scale(1)', transformOrigin: 'top left', width: `${width}px`, height: `${height}px` },
        filter: (node: HTMLElement) => !(node.classList && node.classList.contains('no-print'))
      });

      if (!imageBlob) return;
      const imgData = await new Promise<string>((res) => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result as string);
        reader.readAsDataURL(imageBlob);
      });

      const pdfWidth = 210;
      const pdfHeight = (height * pdfWidth) / width;
      const finalPdf = new jsPDF('p', 'mm', [pdfWidth, pdfHeight]);
      finalPdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      const pdfBlob = finalPdf.output('blob');
      const timestamp = Date.now();
      const filePath = `${faculty.staff_no}/report_${timestamp}.pdf`;

      await supabase.storage.from('faculty-progress-pdfs').upload(filePath, pdfBlob, { upsert: true, contentType: 'application/pdf' });
      const { data: urlData } = supabase.storage.from('faculty-progress-pdfs').getPublicUrl(filePath);

      await supabase.from('faculty_progress_reports').insert([{
        faculty_id: faculty.staff_no,
        pdf_url: urlData.publicUrl,
        created_at: new Date().toISOString()
      }]);

      alert("Full Report PDF generated and stored in history!");
    } catch (error: any) {
      console.error("PDF ERROR:", error);
      alert("Error generating PDF.");
    }
  };

  if (loading) return <div className="p-10 text-center font-bold text-blue-600 uppercase tracking-widest">Loading Your Profile...</div>;

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-5xl mx-auto overflow-visible">
        <div className="bg-white shadow-2xl p-8 border border-gray-300" ref={reportRef}>

          <div className="border-b-4 border-double border-black pb-4 mb-8 text-center">
            <h1 className="text-xl md:text-2xl font-black uppercase tracking-tight text-gray-900">
              Vel Tech High Tech Dr.Rangarajan Dr.Sakunthala Engineering College
            </h1>
            <p className="text-[11px] font-bold uppercase tracking-widest mt-1 text-gray-700">
              An Autonomous Institution · Affiliated to Anna University
            </p>
            <div className="border-t border-black my-4 opacity-20"></div>
            <h2 className="text-xl font-black underline mb-6 uppercase tracking-tighter text-center">
              Faculty Progress Report
            </h2>
            <div className="grid grid-cols-3 gap-4 text-[11px] font-bold text-left px-4">
              <p className="flex flex-col font-black text-gray-900"><span className="text-[9px] text-gray-500 uppercase">Faculty Name</span>{faculty?.name}</p>
              <p className="flex flex-col font-black text-gray-900"><span className="text-[9px] text-gray-500 uppercase">Staff Number</span>{faculty?.staff_no}</p>
              <p className="flex flex-col font-black text-gray-900"><span className="text-[9px] text-gray-500 uppercase">Designation</span>{faculty?.designation}</p>
            </div>
          </div>

          {subjects.map((sub, sIdx) => (
            <div key={sub.id} className="mb-10 border-2 border-black p-6 rounded-lg bg-white">
              <h2 className="bg-black text-white px-4 py-1 inline-block text-sm font-bold uppercase mb-4 text-center">Subject Block #{sIdx + 1}</h2>
              <div className="grid grid-cols-2 gap-4 mb-6">
                {['semester', 'academicYear', 'courseCode', 'courseTitle'].map((field) => (
                  <div key={field} className="flex flex-col">
                    <span className="text-[10px] font-bold text-gray-600 uppercase tracking-tighter">{field.replace(/([A-Z])/g, ' $1')}</span>
                    <input disabled={!isEditing} className="border-b border-black p-1 outline-none text-sm font-medium disabled:bg-gray-50" value={(sub as any)[field]} onChange={e => {
                      const updated = [...subjects]; (updated[sIdx] as any)[field] = e.target.value; setSubjects(updated);
                    }} />
                  </div>
                ))}
              </div>

              {isEditing && (
                <div className="mb-6 no-print bg-gray-50 p-3 border border-dashed border-gray-400 text-center">
                  <label className="block text-[10px] font-black mb-2 uppercase">Assign Section:</label>
                  <div className="flex justify-center gap-4">
                    {['A', 'B', 'C'].map(s => (
                      <button key={s} onClick={() => handleSectionSelect(sIdx, s)} className="border-2 border-black px-4 py-1 font-bold text-xs hover:bg-black hover:text-white transition-all uppercase">Section {s}</button>
                    ))}
                  </div>
                </div>
              )}

              {sub.activeSections.map(sec => (
                <div key={sec} className="mt-8 border-t-2 border-black pt-4">
                  <div className="flex justify-between items-center mb-4">
                    <span className="bg-yellow-400 text-black px-3 py-1 text-xs font-black border border-black italic inline-block">SECTION {sec}</span>
                    {isEditing && (
                      <button onClick={() => removeSection(sIdx, sec)} className="text-red-600 no-print flex items-center gap-1 font-black text-[10px] uppercase hover:underline">
                        <Trash2 size={14} /> Remove Section
                      </button>
                    )}
                  </div>

                  <table className="w-full border-collapse border border-black text-[10px] mb-6">
                    <thead className="bg-gray-100 uppercase">
                      <tr>
                        <th className="border border-black p-1 w-20">UNIT</th>
                        <th className="border border-black p-1">STATUS %</th>
                        <th className="border border-black p-1">START DATE</th>
                        <th className="border border-black p-1">END DATE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.keys(sub.sectionData[sec].unit_progress).map(unit => (
                        <tr key={unit}>
                          <td className="border border-black p-1 font-bold bg-gray-50 text-center">{unit}</td>
                          {['status', 'start', 'end'].map(type => (
                            <td key={type} className="border border-black p-0">
                              <input disabled={!isEditing} type={type === 'status' ? 'text' : 'date'} className="w-full text-center outline-none p-1 disabled:bg-white" value={(sub.sectionData[sec].unit_progress as any)[unit][type]} onChange={e => {
                                const updated = [...subjects]; (updated[sIdx].sectionData[sec].unit_progress as any)[unit][type] = e.target.value; setSubjects(updated);
                              }} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <h4 className="text-[10px] font-bold underline mb-2 uppercase text-center">II. Course Coverage Checklist</h4>
                  <table className="w-full border-collapse border border-black text-[10px] mb-4 text-center">
                    <thead className="bg-gray-100 uppercase">
                      <tr>
                        <th className="border border-black p-1 text-left">Deliverables</th>
                        {['U1', 'U2', 'U3', 'U4', 'U5'].map(u => <th key={u} className="border border-black p-1 w-10">{u}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(sub.sectionData[sec].coverage_checklist).map(([key, vals]) => (
                        <tr key={key}>
                          <td className="border border-black p-1 text-left font-bold bg-gray-50">{key}</td>
                          {vals.map((v, i) => (
                            <td key={i} className={`border border-black font-bold text-lg ${v ? 'bg-blue-100' : ''} ${isEditing ? 'cursor-pointer' : ''} text-center`}
                              onClick={() => {
                                if (!isEditing) return;
                                const updated = [...subjects]; updated[sIdx].sectionData[sec].coverage_checklist[key][i] = !v; setSubjects(updated);
                              }}
                            >{v ? '✓' : ''}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          ))}

          {isEditing && (
            <div className="no-print mb-10 text-center">
              <button onClick={addNewSubject} className="bg-blue-600 text-white font-black px-12 py-4 rounded-full hover:bg-blue-700 shadow-xl uppercase text-xs transition-all tracking-widest text-center">+ Add Subject</button>
            </div>
          )}

          <div className="mt-10">
            <p className="text-[10px] font-black underline uppercase text-center">HOD REMARKS:</p>
            <textarea disabled={!isEditing} className="w-full border border-black p-2 h-20 mt-1 text-xs outline-none disabled:bg-gray-50" value={hodRemarks} onChange={e => setHodRemarks(e.target.value)} />
          </div>

          {/* SIGNATURE SECTION */}
          <div className="mt-20 flex justify-between items-end px-10 pb-4">
            <div className="text-center w-48 border-t-2 border-black pt-2">
              <p className="text-[10px] font-black uppercase">Faculty Signature</p>
            </div>
            <div className="text-center w-48 border-t-2 border-black pt-2">
              <p className="text-[10px] font-black uppercase">HOD Signature</p>
            </div>
          </div>

          <div className="mt-12 no-print flex flex-col gap-4 text-center">
            <div className="grid grid-cols-2 gap-4">
              <button onClick={handleSaveDataOnly} className="bg-blue-900 text-white font-black py-4 rounded hover:bg-blue-800 uppercase shadow-lg text-sm tracking-widest transition-all text-center">Save All Data</button>
              <button onClick={() => setIsEditing(true)} className="bg-orange-500 text-white font-black py-4 rounded hover:bg-orange-600 uppercase shadow-lg text-sm tracking-widest transition-all text-center">Edit Details</button>
            </div>
            <button
              onClick={generateAndUploadFullPDF}
              className={`w-full font-black py-5 rounded uppercase shadow-2xl text-base tracking-widest transition-all text-center ${isEditing
                  ? 'bg-gray-400 cursor-not-allowed text-gray-200'
                  : 'bg-green-700 text-white hover:bg-green-800'
                }`}
            >
              {isEditing ? "Save All Data First to Enable PDF" : "Upload Full Report PDF"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}