'use client'
import { useState, useEffect } from 'react'
import { supabase } from './supabase'
export default function Home() {
  const [showForm, setShowForm] = useState(false)
  const [jobs, setJobs] = useState<any[]>([])
  const [user, setUser] = useState<any | null>(null)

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
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('user_id', user?.id)
  
    if (data) {
      setJobs(data)
    }
  }

  const [customer, setCustomer] = useState('')
const [appliance, setAppliance] = useState('')
const [problem, setProblem] = useState('')
const [editingId, setEditingId] = useState(null)
const [search, setSearch] = useState('')

const addJob = async () => {

  if (editingId) {
    await supabase
      .from('jobs')
      .update({
        customer,
        appliance,
        problem
      })
      .eq('id', editingId)
  
    setEditingId(null)
    fetchJobs()
  
    setCustomer('')
    setAppliance('')
    setProblem('')
  
    return
  }

  if (editingId) {
    const { error } = await supabase
      .from('jobs')
      .update({
        customer,
        appliance,
        problem
      })
      .eq('id', editingId)
  
    if (error) {
      alert(error.message)
      return
    }
  
    fetchJobs()
  
    setEditingId(null)
    setCustomer('')
    setAppliance('')
    setProblem('')
  
    return
  }

  const { error } = await supabase
    .from('jobs')
    .insert([
      {
        customer,
        appliance,
        problem,
        status: 'Pending',
        user_id: user?.id,
        created_at: new Date()
      }
    ])

    if (error) {
      console.log(error)
      alert(error.message)
      return
    }

  const newJob = {
    customer,
    appliance,
    problem,
    status: 'Pending'
  }

  setJobs([...jobs, newJob])

  setCustomer('')
  setAppliance('')
  setProblem('')
}
const startRepair = async (jobId:number) => {

  await supabase
    .from('jobs')
    .update({ status: 'In Progress' })
    .eq('id', jobId)

  fetchJobs()
}

const completeRepair = async (jobId:number) => {

  await supabase
    .from('jobs')
    .update({ status: 'Completed' })
    .eq('id', jobId)

  fetchJobs()
}

const deleteJob = async (jobId:number) => {
  await supabase
    .from('jobs')
    .delete()
    .eq('id', jobId)

  fetchJobs()
}

  return (
    <main className="p-8 bg-gray-100 min-h-screen">

      <h1 className="text-4xl font-bold mb-6">
        Repair Job Tracker
      </h1>

      {user ? (
<>
<p className="mb-4">
  Logged in: {user.email}
</p>

<button
  onClick={signOut}
  className="bg-gray-600 text-white px-3 py-1 rounded ml-4"
>
  Logout
</button>

</>
) : (

<button
  onClick={signInWithGoogle}
  className="bg-red-500 text-white px-4 py-2 rounded mb-4"
>
  Sign in with Google
</button>

)}

      <button
  onClick={() => setShowForm(!showForm)}
  className="bg-blue-600 text-white px-4 py-2 rounded mb-6"
>
  + Create New Job
</button>

<div className="grid grid-cols-3 gap-4 mb-6">

<div className="bg-yellow-100 p-4 rounded shadow">
<h3 className="font-bold">Pending</h3>
<p>
{
jobs.filter(job => job.status === 'Pending').length
}
</p>
</div>

<div className="bg-blue-100 p-4 rounded shadow">
<h3 className="font-bold">In Progress</h3>
<p>
{
jobs.filter(job => job.status === 'In Progress').length
}
</p>
</div>

<div className="bg-green-100 p-4 rounded shadow">
<h3 className="font-bold">Completed</h3>
<p>
{
jobs.filter(job => job.status === 'Completed').length
}
</p>
</div>

</div>

<input
type="text"
placeholder="Search customer..."
value={search}
onChange={(e) => setSearch(e.target.value)}
className="border p-2 rounded w-full mb-4"
/>

      <div className="flex gap-6">

      {showForm && (
<div className="bg-white p-6 rounded shadow w-2/3">

          <h2 className="text-2xl font-bold mb-4">
            New Repair Job
          </h2>

          <input
  type="text"
  placeholder="Customer name"
  value={customer}
  onChange={(e) => setCustomer(e.target.value)}
  className="border p-2 w-full mb-3 rounded"
/>

<input
  type="text"
  placeholder="Appliance type"
  value={appliance}
  onChange={(e) => setAppliance(e.target.value)}
  className="border p-2 w-full mb-3 rounded"
/>

<textarea
  placeholder="Problem description"
  value={problem}
  onChange={(e) => setProblem(e.target.value)}
  className="border p-2 w-full rounded"
/>
<button
onClick={addJob}
className="bg-green-600 text-white px-4 py-2 rounded mt-4"
>
Save Job
</button>

        </div>

)}

        <div className="w-1/3">

          <div className="bg-white p-4 rounded shadow mb-4">
            <h2 className="font-bold">Pending</h2>
            <p>
{
jobs.filter(job =>
job.status === 'Pending' &&
job.customer.toLowerCase().includes(search.toLowerCase())
).length
} Jobs
</p>
            {jobs
.filter(job =>
job.customer.toLowerCase().includes(search.toLowerCase())
)
.map((job,index) =>
  job.status === 'Pending' && (
  <div key={index} className="border p-2 mt-2 rounded">
    <p><b>{job.customer}</b></p>
    <p>{job.appliance}</p>
    <p>{job.problem}</p>

    <p className="text-sm text-gray-500">
  Created: {new Date(job.created_at).toLocaleDateString()}
</p>

    <button
  onClick={() => startRepair(job.id)}
  className="bg-blue-500 text-white px-2 py-1 rounded mt-2"
>
  Start Repair
</button>

<button
onClick={() => {
setCustomer(job.customer)
setAppliance(job.appliance)
setProblem(job.problem)
setEditingId(job.id)
}}
className="bg-yellow-500 text-white px-2 py-1 rounded mt-2 ml-2"
>
Edit
</button>

<button
  onClick={() => deleteJob(job.id)}
  className="bg-red-500 text-white px-2 py-1 rounded mt-2 ml-2"
>
  Delete
</button>

  </div>
))
}
          </div>

          <div className="bg-white p-4 rounded shadow mb-4">
  <h2 className="font-bold">In Progress</h2>

  <p>
    {jobs.filter(job => job.status === 'In Progress').length} Jobs
  </p>

  {jobs
    .filter(job => job.status === 'In Progress')
    .map((job, index) => (
      <div key={index} className="border p-2 mt-2 rounded">
        <p><b>{job.customer}</b></p>
        <p>{job.appliance}</p>
        <p>{job.problem}</p>

        <button
  onClick={() => completeRepair(job.id)}
  className="bg-green-600 text-white px-2 py-1 rounded mt-2"
>
  Complete Repair
</button>
      </div>
    ))}
</div>

          <div className="bg-white p-4 rounded shadow">
  <h2 className="font-bold">Completed</h2>

  <p>
    {jobs.filter(job => job.status === 'Completed').length} Jobs
  </p>

  {jobs
    .filter(job => job.status === 'Completed')
    .map((job, index) => (
      <div key={index} className="border p-2 mt-2 rounded">
        <p><b>{job.customer}</b></p>
        <p>{job.appliance}</p>
        <p>{job.problem}</p>

        <button
  onClick={() => deleteJob(index)}
  className="bg-red-500 text-white px-2 py-1 rounded mt-2"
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