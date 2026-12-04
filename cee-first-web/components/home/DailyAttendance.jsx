'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';

const CENTER_ID = process.env.NEXT_PUBLIC_DEV_CENTER_ID;

function AttendanceGroup({attendance, group}) {
    const group_id = group?.id
    const group_name = group?.name || ""

    if (group_id) {
        attendance = attendance.filter((a) => a.group_id == group_id)
    }

    return (
        <div className='w-full md:w-[30%]'>
            <h2>{group_name} Attendance</h2>
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                        <tr>
                            <th className="px-6 py-3">Name</th>
                            <th className="px-6 py-3">In</th>
                            <th className="px-6 py-3">Out</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                    {attendance?.map((a) => (
                        <tr key={a.id || a.student_id} className="hover:bg-slate-50 hover:cursor-pointer" onClick={() => window.location.pathname = "/students/"+a.student_id}>
                            <td className="px-6 py-4 font-medium text-slate-900">
                            {a.first_name} {a.last_name || ''}
                            </td>
                            <td className="px-6 py-4 text-slate-600">{a.signed_in?.split("T")[1].substring(0,5) || " - "}</td>
                            <td className="px-6 py-4 text-slate-600">{a.signed_out?.split("T")[1].substring(0,5) || " - "}</td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            </div>
        </div>
    )
}

export default function DailyAttendance() {
    const [attendance, setAttendance] = useState([])
    const [groups, setGroups] = useState([])
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadAttendace = async () => {
        setLoading(true)
        try{
            const g_data = apiFetch(`/api/v1/centers/${CENTER_ID}/groups`)
            const a_data = apiFetch(`/api/v1/centers/${CENTER_ID}/attendance?date=`+(new Date().toISOString().split("T")[0])+`&all_students=true`)
            setAttendance(await a_data)
            setGroups(await g_data)
        } catch (e) {
            setError("Failed to fetch data: "+e.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadAttendace()
        const refresh = setInterval(loadAttendace, 60000); //This will refresh the data at regularIntervals of refreshTime
        return () => clearInterval(refresh) //Clear interval on component unmount to avoid memory leak
    },[])

    return (
        <div className='w-full md:flex md:justify-around md:flex-wrap '>
            {error && (
                <div className="bg-red-50 text-red-700 p-4 rounded-md mb-6 border border-red-200 text-sm">
                {error}
                </div>
            )}

            {loading ? (
                <div className="text-center py-12 text-slate-500">Loading attendance...</div>
            ) : groups?.length ? 
                groups.map((g) => (<AttendanceGroup key={g.id} id={g.id} group={g} attendance={attendance}/>)) : (
                <AttendanceGroup attendance={attendance}/>
            )}
        </div>
    )
}

