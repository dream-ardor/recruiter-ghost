import { createClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { generateText } from 'ai'
import { openai } from '@ai-sdk/openai'
import { SubmitButton } from './SubmitButton' 

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default async function Page() {
  const { data: candidates } = await supabase
    .from('candidates')
    .select('*')
    .order('created_at', { ascending: false })

  async function deleteCandidate(formData: FormData) {
    'use server'
    const id = formData.get('id')

    const { error } = await supabase
      .from('candidates')
      .delete()
      .eq('id', id) // Only delete the row where the ID matches

    if (error) {
      console.error("Delete failed:", error.message)
    }
    else {
      console.log("Candidate deleted successfully")
    }

    revalidatePath('/')
  }

    async function addCandidate(formData: FormData) {
      'use server'
      
      const full_name = formData.get('full_name') as string
      const email = formData.get('email') as string
      const resume_text = formData.get('resume_text') as string
  
      if (!full_name || !email || !resume_text) return;
  
      try {
        const { text } = await generateText({
          model: openai('gpt-4o'),
          // We are now asking for JSON - the language of APIs
          system: `You are an expert technical recruiter. Analyze the resume.
                   Return ONLY a JSON object with two keys: 
                   "summary" (a 2-sentence string) and 
                   "score" (a whole number between 1 and 100).`,
          prompt: resume_text,
        })
  
        // STEP 1: LOGGING (The Engineer's Flashlight)
        console.log("RAW AI RESPONSE:", text);

        // STEP 2: CLEANING (The "Anti-Markdown" Scrub)
      // We remove backticks and the word "json" if the AI included them
      const cleanedText = text
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();
  
        // STEP 3: JSON PARSING
        // We wrap this in a sub-try/catch because JSON.parse is "dangerous" 
        // if the string isn't perfect.
        let aiData;
        try {
          aiData = JSON.parse(cleanedText);
        } catch (e) {
          console.error("JSON Parsing failed. Cleaned text was:", cleanedText);
          aiData = { summary: "Error parsing AI response.", score: 0 };
        }
  
        const { error: dbError } = await supabase.from('candidates').insert([{ 
          full_name, 
          email, 
          resume_text,
          ai_summary: aiData.summary,
          match_score: aiData.score
        }])
  
        if (dbError) throw new Error(dbError.message)
  
        revalidatePath('/')
  
      } catch (error) {
        console.error("Critical Error:", error)
      }
    }

    return (
      <main className="p-10 max-w-4xl mx-auto bg-white min-h-screen">
       <h1 className="text-4xl font-extrabold mb-8 text-slate-950">Recruiter Ghost</h1>

{/* THE RESTORED FORM SECTION */}
<form action={addCandidate} className="mb-12 p-8 bg-slate-100 border-2 border-slate-200 rounded-2xl flex flex-col gap-6">
  <h2 className="text-2xl font-bold text-slate-900">Add New Candidate</h2>
  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
    <div className="flex flex-col gap-2">
      <label className="font-bold text-slate-800">Full Name</label>
      <input name="full_name" placeholder="e.g. Dan Smith" className="p-3 border-2 border-slate-300 rounded-lg text-black outline-none focus:border-indigo-500" required />
    </div>
    <div className="flex flex-col gap-2">
      <label className="font-bold text-slate-800">Email Address</label>
      <input name="email" type="email" placeholder="dan@example.com" className="p-3 border-2 border-slate-300 rounded-lg text-black outline-none focus:border-indigo-500" required />
    </div>
  </div>
  <div className="flex flex-col gap-2">
    <label className="font-bold text-slate-800">Resume Content</label>
    <textarea name="resume_text" placeholder="Paste resume text here..." className="p-3 border-2 border-slate-300 rounded-lg h-40 text-black outline-none focus:border-indigo-500" required />
  </div>
  
  {/* Using your new interactive button component here! */}
  <SubmitButton />
</form>
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-slate-900">Active Pipeline</h2>
          {candidates?.map((c) => (
            <div key={c.id} className="p-6 border-2 border-slate-200 rounded-2xl bg-white shadow-md relative">
              
              {/* NEW: DELETE BUTTON FORM */}
              <form action={deleteCandidate} className="absolute top-4 right-4">
                <input type="hidden" name="id" value={c.id} />
                <button className="text-slate-400 hover:text-red-600 font-bold p-2 transition-colors">
                  ✕
                </button>

              </form>
  
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-black text-2xl text-slate-950">{c.full_name}</h3>
                  <p className="text-slate-700 font-medium">{c.email}</p>
                </div>
                <div className="text-right mr-8"> {/* Adjusted margin for the X button */}
                  <span className="block text-3xl font-black text-indigo-700">{c.match_score}</span>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-tighter">Match Score</span>
                </div>
              </div>
              <div className="bg-slate-50 p-4 rounded-lg border-l-4 border-indigo-500 text-slate-900">
                 <span className="font-bold text-indigo-700">AI Analysis:</span> {c.ai_summary}
              </div>
            </div>
          ))}
        </div>
      </main>
    )
  }