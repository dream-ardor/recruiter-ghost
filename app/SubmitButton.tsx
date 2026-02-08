'use client'
import { useFormStatus } from 'react-dom'

export function SubmitButton() {
  const { pending } = useFormStatus()

  return (
    <button 
      type="submit" 
      disabled={pending}
      className={`p-4 rounded-xl font-bold text-lg transition-all shadow-lg ${
        pending ? 'bg-slate-400 cursor-not-allowed' : 'bg-indigo-700 hover:bg-indigo-800 text-white'
      }`}
    >
      {pending ? '🤖 AI is Analyzing...' : 'Analyze & Add to Pipeline'}
    </button>
  )
}