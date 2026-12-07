'use client';

import Link from 'next/link';
import { useState } from 'react'
import Button from "@/components/ui/Button";
import { apiFetch } from "@/lib/api";

export default function Login() {
  const [error, setError] = useState(null)

  const onSubmit = (ev) => {
    ev.preventDefault()
    const formData = new FormData(ev.currentTarget);
    const payload = Object.fromEntries(formData.entries());
    apiFetch('/api/v1/auth/login', {
      "method": "POST",
      "body": JSON.stringify(payload)
    }).then((res) => {

    }).catch((err) => {
      setError(err.message)
    })
  }
  return (
    <div className="fixed inset-0 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-xl">
        <h2 className="text-slate-900 text-center font-bold"><Link href="/">
          <span className="text-emerald-400">CEE-First</span>
        </Link> Login</h2>
        <form onSubmit={(onSubmit)} className="border-b border-t border-slate-200 my-6 py-6">
        <div className='py-2'>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
          <input
              name='email'
              type="email"
              required
              className="w-full border border-slate-300 rounded-md p-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>
        <div className='py-2'>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Password *</label>
          <input
              name='password'
              type="password"
              required
              className="w-full border border-slate-300 rounded-md p-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>
        <div className="text-slate-900 text-center py-2">
          <Button type="submit">Sign In</Button>
        </div>
        </form>
        {error && (<div className="text-center bg-red-50 text-red-700 p-4 rounded-md mb-6 border border-red-200 text-sm">
          {error}
        </div>)}
        <div className="text-slate-900 text-center">
          Reset Password
        </div>
      </div>
    </div>
  );
}