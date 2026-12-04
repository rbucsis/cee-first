'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import Button from '@/components/ui/Button';
import QuickForm from '@/components/ui/QuickForm';
import ConfirmationModal from '@/components/ui/ConfirmationModal';

const CENTER_ID = process.env.NEXT_PUBLIC_DEV_CENTER_ID;

export default function AttendancePage() {
  const [attendance, setAttendance] = useState([]);
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteConfim, setShowDeleteConfirm] = useState(null)

  const loadAttendance = async () => {
    if (!CENTER_ID) {
      setError('NEXT_PUBLIC_DEV_CENTER_ID is not configured in .env.local');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const s_data = apiFetch(`/api/v1/centers/${CENTER_ID}/students`)
      const data = await apiFetch(`/api/v1/centers/${CENTER_ID}/attendance`);
      console.log(data)
      data.sort((a, b) => (new Date(b.signed_in) - new Date(a.signed_in)))
      setAttendance(data);
      setStudents(await s_data)
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendance();
  }, []);

  const onSave = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = Object.fromEntries(formData.entries());
    const a_id = payload.id
    const formattedPayload = {
        student_id: payload.student_id,
        signed_in: payload.signed_in,
        signed_out: payload.signed_out || null
    };
  
    try {
      if (a_id) {
        apiFetch(`/api/v1/attendance/${a_id}`, {
          "method": "PUT",
          "body": JSON.stringify(formattedPayload)
        })
      } else {
        apiFetch(`/api/v1/centers/${CENTER_ID}/attendance`, {
          "method": "POST",
          "body": JSON.stringify(formattedPayload)
        })
      }
      loadAttendance()
      setShowModal(false)
    } catch (e) {
      alert("An error occurred saving the attendance record: "+e.message)
    }
  }

  const onDelete = async (attendance_id) => {
    try {
      await apiFetch(`/api/v1/attendance/${attendance_id}`, {
        "method": "DELETE"
      })
      loadAttendance()
      setShowDeleteConfirm(null)
      setShowModal(false)
    } catch (e) {
      alert("Error deleting record: "+e.message)
    }
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-main">Attendance</h2>
          <p className="text-sm text-muted">View Attendance Records for your students</p>
        </div>
        <Button
          onClick={() => setShowModal(true)}
        >
          + Add Record
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 p-4 rounded-md mb-6 border border-red-200 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading attendance...</div>
      ) : attendance.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center text-slate-500">
          No attendance recorded. Click "+ Add Record" to create one.
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Signed In</th>
                <th className="px-6 py-3">Signed Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attendance.map((a) => (
                <tr key={a.id || a.student_id} className="hover:bg-slate-50 hover:cursor-pointer" onClick={() => setShowModal(a)}>
                  <td className="px-6 py-4 font-medium text-slate-900">
                    {a.first_name} {a.last_name || ''}
                  </td>
                  <td className="px-6 py-4 text-slate-600">{a.signed_in || ' - '}</td>
                  <td className="px-6 py-4 text-slate-600">{a.signed_out || ' - '}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {showModal && (
        <QuickForm onCancel={() => setShowModal(false)} onSave={onSave} onDelete={typeof showModal == 'object' ? () => setShowDeleteConfirm(showModal) : null} title='Attendance'>
          <input type='hidden' name='id' value={typeof showModal == 'object' ? showModal.id : ""} />
          <div>
            <label className="block text-xs font-semibold text-main mb-1">Student *</label>
            <select
                id='student_id'
                name='student_id'
                type="text"
                defaultValue={typeof showModal == 'object' ? showModal.student_id : ""}
                required
                className="w-full border border-muted rounded-md p-2 text-sm focus:ring-2 focus:ring-primary outline-none"
            >
                <option value="">-Select Student-</option>
                {students?.map((s) => (
                    <option value={s.id} key={s.id} id={s.id}>{s.first_name || ""} {s.last_name || ""}</option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Sign In *</label>
            <input
                name='signed_in'
                type="datetime-local"
                defaultValue={typeof showModal == 'object' ? showModal.signed_in : ""}
                className="w-full border border-slate-300 rounded-md p-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Sign Out</label>
            <input
                name='signed_out'
                type="datetime-local"
                defaultValue={typeof showModal == 'object' ? showModal.signed_out : ""}
                className="w-full border border-slate-300 rounded-md p-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>
        </QuickForm>
      )}
      {showDeleteConfim && (
        <ConfirmationModal 
          title='Delete Attendance Record' 
          message={'Delete Attendance Record for '+showDeleteConfim.first_name+" "+(showDeleteConfim.last_name || "")+"?"} 
          onCancel={() => setShowDeleteConfirm(null)}
          onConfirm={() => onDelete(showDeleteConfim.id)}
        />
      )}
    </div>
  );
}