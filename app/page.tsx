'use client'
import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import { toast } from 'sonner';

export default function Home() {
  const [showForm, setShowForm] = useState(false)
  const [jobs, setJobs] = useState<any[]>([])
  const [aiPlan, setAiPlan] = useState<string>('');
  const [loadingAiId, setLoadingAiId] = useState<string | null>(null);
  const [activeAiJobId, setActiveAiJobId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [jobToDelete, setJobToDelete] = useState<any | null>(null);
  const [user, setUser] = useState<any | null>(null)
  const [formErrors, setFormErrors] = useState({ customer: '', appliance: '', problem: '' });

  const [customer, setCustomer] = useState('')
  const [appliance, setAppliance] = useState('')
  const [problem, setProblem] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [image, setImage] = useState<File | null>(null)

  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google'
    })
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setJobs([])
  }

  useEffect(() => {
    const getUser = async () => {
      const { data } = await supabase.auth.getUser()
      if (data.user) {
        setUser(data.user)
      }
    }
    getUser()
  }, [])
   
  useEffect(() => {
    if (user) {
      fetchJobs()
    }
  }, [user])
  
  const fetchJobs = async () => {
    try {
      setIsLoading(true);
      setIsError(false);
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .order('created_at', { ascending: false });
  
      if (error) throw error;
      setJobs(data || []);
    } catch (err) {
      console.error(err);
      setIsError(true);
      toast.error('Failed to fetch repair jobs');
    } finally {
      setIsLoading(false);
    }
  }

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();

    let imageUrl = ''

if (image) {
  const fileName = `${Date.now()}-${image.name}`

  const { data, error } = await supabase.storage
    .from('repair-images')
    .upload(fileName, image)

  if (error) {
    toast.error('Image upload failed')
    return
  }

  imageUrl = supabase.storage
    .from('repair-images')
    .getPublicUrl(fileName)
    .data.publicUrl
}
    
    const errors = { customer: '', appliance: '', problem: '' };
    let hasError = false;

    if (!customer.trim()) {
      errors.customer = 'Customer name is required';
      hasError = true;
    }
    if (!appliance.trim()) {
      errors.appliance = 'Equipment type is required';
      hasError = true;
    }

    if (hasError) {
      setFormErrors(errors);
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      const { error } = await supabase.from('jobs').insert([
        {
          customer,
          appliance,
          problem,
          status: 'Pending',
          user_id: user?.id,
          image_url: imageUrl
        }
      ]);

      if (error) throw error;

      toast.success('Job created successfully!');

      try {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer re_LzF38Sy5_JmS15bAfKbhoHS3FBswiro5s',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'onboarding@resend.dev',
            to: 'fursovanatasha13@gmail.com',
            subject: 'New Repair Job Created',
            html: `
              <h2>New Repair Job</h2>
              <p><strong>Customer:</strong> ${customer}</p>
              <p><strong>Appliance:</strong> ${appliance}</p>
              <p><strong>Problem:</strong> ${problem}</p>
              <p><strong>Status:</strong> Pending</p>
            `,
          }),
        });
      } catch (emailErr) {
        console.error('Browser network email failed:', emailErr);
      }
      
      setCustomer('');
      setAppliance('');
      setProblem('');
      setFormErrors({ customer: '', appliance: '', problem: '' });
      setShowForm(false);
      fetchJobs();
    } catch (err) {
      console.error(err);
      toast.error('Failed to create job');
    }
  };

  const generateAiPlan = async (jobId: string, appliance: string, problem: string) => {
    setAiPlan('');
    setActiveAiJobId(jobId);
    setLoadingAiId(jobId);

    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appliance, problem }),
      });

      if (!response.ok) throw new Error('AI request failed');

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value);
          setAiPlan((prev) => prev + chunk);
        }
      }
    } catch (err) {
      console.error(err);
      setAiPlan('Failed to generate diagnostic plan. Please check your AI API configurations.');
    } finally {
      setLoadingAiId(null);
    }
  };

  const startRepair = async (jobId: number) => {
    await supabase
      .from('jobs')
      .update({ status: 'In Progress' })
      .eq('id', jobId)
    fetchJobs()
  }

  const completeRepair = async (jobId: number) => {
    await supabase
      .from('jobs')
      .update({ status: 'Completed' })
      .eq('id', jobId)
    fetchJobs()
  }

  const deleteJob = async (jobId: number) => {
    try {
      const { error } = await supabase
        .from('jobs')
        .delete()
        .eq('id', jobId)

      if (error) throw error;
      toast.success('Job deleted successfully');
      fetchJobs();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete job');
    } finally {
      setIsDeleteModalOpen(false);
      setJobToDelete(null);
    }
  }

  return (
    <main className="p-8 bg-gray-100 min-h-screen">
      {isDeleteModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6">
            <div className="flex items-center justify-center w-12 h-12 bg-red-100 rounded-full text-red-600 text-xl mx-auto mb-4">
              ⚠️
            </div>
            <h3 className="text-lg font-bold text-gray-950 text-center">Delete Repair Job</h3>
            <p className="text-sm text-gray-500 text-center mt-2">
              Are you sure you want to delete the repair job for <span className="font-semibold text-gray-700">{jobToDelete?.customer}</span>? This action cannot be undone.
            </p>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setJobToDelete(null);
                }}
                className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => jobToDelete && deleteJob(jobToDelete.id)}
                className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold">RepairHub</h1>
          <p className="text-gray-500">Track and manage repair jobs</p>
        </div>
        <button
          onClick={signOut}
          className="bg-red-500 text-white px-4 py-2 rounded"
        >
          Logout
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-yellow-100 p-4 rounded shadow">
          <h2 className="font-bold">Pending</h2>
          <p className="text-2xl">{jobs.filter(job => job.status === "Pending").length}</p>
        </div>
        <div className="bg-blue-100 p-4 rounded shadow">
          <h2 className="font-bold">In Progress</h2>
          <p className="text-2xl">{jobs.filter(job => job.status === "In Progress").length}</p>
        </div>
        <div className="bg-green-100 p-4 rounded shadow">
          <h2 className="font-bold">Completed</h2>
          <p className="text-2xl">{jobs.filter(job => job.status === "Completed").length}</p>
        </div>
      </div>

      {user ? (
        <>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-blue-600 text-white px-4 py-2 rounded mb-6"
          >
            {showForm ? 'Hide Form' : '+ Create New Job'}
          </button>

          <input
            type="text"
            placeholder="Search customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border p-2 rounded w-full mb-4"
          />
        </>
      ) : (
        <button
          onClick={signInWithGoogle}
          className="bg-red-500 text-white px-4 py-2 rounded mb-4"
        >
          Sign in with Google
        </button>
      )}
 
      {isLoading && <p className="text-gray-600 text-center py-4">Loading repair jobs...</p>}
      {isError && <p className="text-red-500 text-center py-4">Something went wrong. Please try again later.</p>}

      <div className="flex gap-6">
        {showForm && (
          <form onSubmit={handleCreateJob} className="bg-white p-6 rounded shadow w-2/3 h-fit">
            <h2 className="text-2xl font-bold mb-4">New Repair Job</h2>

            <div className="mb-3">
              <input
                type="text"
                placeholder="Customer name"
                value={customer}
                onChange={(e) => {
                  setCustomer(e.target.value);
                  setFormErrors(prev => ({ ...prev, customer: '' }));
                }}
                className={`border p-2 w-full rounded transition-colors ${formErrors.customer ? 'border-red-500 bg-red-50' : 'border-gray-300'}`}
              />
              {formErrors.customer && <p className="text-red-500 text-xs mt-1">{formErrors.customer}</p>}
            </div>

            <div className="mb-3">
              <input
                type="text"
                placeholder="Appliance type"
                value={appliance}
                onChange={(e) => {
                  setAppliance(e.target.value);
                  setFormErrors(prev => ({ ...prev, appliance: '' }));
                }}
                className={`border p-2 w-full rounded transition-colors ${formErrors.appliance ? 'border-red-500 bg-red-50' : 'border-gray-300'}`}
              />
              {formErrors.appliance && <p className="text-red-500 text-xs mt-1">{formErrors.appliance}</p>}
            </div>

            <div className="mb-3">
  <textarea
    placeholder="Problem description"
    value={problem}
    onChange={(e) => setProblem(e.target.value)}
    className="border p-2 w-full rounded border-gray-300"
  />
</div>

<div className="mb-3">
  <input
    type="file"
    accept="image/*"
    onChange={(e) => {
      if (e.target.files && e.target.files[0]) {
        setImage(e.target.files[0])
      }
    }}
    className="border p-2 rounded w-full"
  />
</div>

            <button
              type="submit"
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded mt-2 w-full font-medium transition-colors"
            >
              Save Job
            </button>
          </form>
        )}

        <div className="w-1/3 flex flex-col gap-4">
          <div className="bg-white p-4 rounded shadow max-h-[400px] overflow-y-auto">
            <h2 className="font-bold border-b pb-1">Pending</h2>
            <p className="text-sm text-gray-500 mt-1">
              {jobs.filter(job => job.status === 'Pending' && job.customer.toLowerCase().includes(search.toLowerCase())).length} Jobs
            </p>
            {jobs
.filter(job => 
  job.customer.toLowerCase().includes(search.toLowerCase())
)
.filter(job => job.status === 'Pending')
.map((job, index) => (
                <div key={index} className="border p-3 mt-2 rounded bg-gray-50">
                  <p><b>{job.customer}</b></p>
                  <p className="text-sm text-gray-700">{job.appliance}</p>
                  <p className="text-sm text-gray-600 italic mt-1">{job.problem}</p>

                  {job.image_url && (
  <img
    src={job.image_url}
    alt="Repair"
    className="w-full h-32 object-cover rounded mt-2"
  />
)}

                  <p className="text-xs text-gray-400 mt-2">
                    Created: {job.created_at ? new Date(job.created_at).toLocaleDateString() : 'Just now'}
                  </p>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => startRepair(job.id)}
                      className="bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs font-medium transition-colors"
                    >
                      Start Repair
                    </button>
                    <button
                      onClick={() => {
                        setCustomer(job.customer)
                        setAppliance(job.appliance)
                        setProblem(job.problem)
                        setEditingId(job.id)
                        setShowForm(true)
                      }}
                      className="bg-yellow-500 hover:bg-yellow-600 text-white px-2 py-1 rounded text-xs font-medium transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => {
                        setJobToDelete(job);
                        setIsDeleteModalOpen(true);
                      }}
                      className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs font-medium transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-100">
                  <button
                    onClick={() => generateAiPlan(job.id, job.appliance, job.problem)}
                    disabled={loadingAiId === job.id}
                    className="px-3 py-1 bg-purple-600 text-white rounded text-sm hover:bg-purple-700 disabled:bg-purple-300 transition-colors"
                  >
                    {loadingAiId === job.id ? '🧠 Thinking...' : '✨ AI Diagnostic'}
                  </button>

                  {activeAiJobId === job.id && aiPlan && (
                    <div className="mt-3 p-3 bg-purple-50 border border-purple-200 rounded text-sm text-gray-700 whitespace-pre-line">
                      <strong className="text-purple-800 block mb-1">🤖 AI Action Plan:</strong>
                      {aiPlan}
                    </div>
                  )}
                </div>
                </div>
              ))
            }
          </div>

          <div className="bg-white p-4 rounded shadow max-h-[400px] overflow-y-auto">
            <h2 className="font-bold border-b pb-1">In Progress</h2>
            <p className="text-sm text-gray-500 mt-1">
            {jobs.filter(job => job.status === 'In Progress' && job.customer.toLowerCase().includes(search.toLowerCase())).length} Jobs
            </p>
            {jobs
.filter(job => 
  job.customer.toLowerCase().includes(search.toLowerCase())
)
.filter(job => job.status === 'In Progress')
.map((job, index) => (
                <div key={index} className="border p-3 mt-2 rounded bg-gray-50">
                  <p><b>{job.customer}</b></p>
                  <p className="text-sm text-gray-700">{job.appliance}</p>
                  <p className="text-sm text-gray-600 italic mt-1">{job.problem}</p>

                  {job.image_url && (
  <img
    src={job.image_url}
    alt="Repair"
    className="w-full h-32 object-cover rounded mt-2"
  />
)}

                  <button
                    onClick={() => completeRepair(job.id)}
                    className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-xs font-medium mt-3 transition-colors"
                  >
                    Complete Repair
                  </button>
                </div>
              ))}
          </div>

          <div className="bg-white p-4 rounded shadow max-h-[400px] overflow-y-auto">
            <h2 className="font-bold border-b pb-1">Completed</h2>
            <p className="text-sm text-gray-500 mt-1">
            {jobs.filter(job => job.status === 'Completed' && job.customer.toLowerCase().includes(search.toLowerCase())).length} Jobs
            </p>
            {jobs
.filter(job => 
  job.customer.toLowerCase().includes(search.toLowerCase())
)
.filter(job => job.status === 'Completed')
.map((job, index) => (
                <div key={index} className="border p-3 mt-2 rounded bg-gray-50">
                  <p><b>{job.customer}</b></p>
                  <p className="text-sm text-gray-700">{job.appliance}</p>
                  <p className="text-sm text-gray-600 italic mt-1">{job.problem}</p>

                  {job.image_url && (
  <img
    src={job.image_url}
    alt="Repair"
    className="w-full h-32 object-cover rounded mt-2"
  />
)}

                  <button
                    onClick={() => {
                      setJobToDelete(job);
                      setIsDeleteModalOpen(true);
                    }}
                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-xs font-medium mt-3 transition-colors"
                  >
                    Delete Job
                  </button>
                </div>
              ))}
          </div>
        </div>
      </div>
    </main>
  );
}