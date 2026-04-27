import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Plus, Trash2, CheckCircle2, Clock, AlertCircle, X, LayoutDashboard, Map, Timer, Target, Edit2, Home, BarChart3, TrendingDown, PlusCircle, Play, Link as LinkIcon, Download, Upload, Zap, Filter, ExternalLink, ArrowLeft, ChevronLeft, ChevronRight, RotateCcw, Pause, Menu
} from 'lucide-react';

// --- DEFINIÇÃO DE TIPOS ---
interface SyllabusTopic { id: string; title: string; learned: boolean; }
interface SubjectLink { id: string; label: string; url: string; }
interface Subject { id: string; name: string; topics: SyllabusTopic[]; links: SubjectLink[]; }
interface Task { id: string; title: string; subjectId: string; status: 'todo' | 'doing' | 'done'; deadline?: string; isFromGuide?: boolean; priority: 'Baixa' | 'Media' | 'Alta'; }

export default function App() {
  const [activeTab, setActiveTab] = useState<'home' | 'board' | 'guide' | 'focus'>('home');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [xp, setXp] = useState(0);
  const [filter, setFilter] = useState<'all' | 'Alta'>('all');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Estados de Modais e Formulários
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [isQuickSubjectMode, setIsQuickSubjectMode] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubjectId, setTaskSubjectId] = useState('');
  const [taskDeadline, setTaskDeadline] = useState('');
  const [taskPriority, setTaskPriority] = useState<'Baixa' | 'Media' | 'Alta'>('Media');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [topicInputs, setTopicInputs] = useState<{[key: string]: string}>({});
  const [pomodoro, setPomodoro] = useState({ minutes: 25, seconds: 0, isActive: false });

  // --- PERSISTÊNCIA DE DADOS (LOCALSTORAGE) ---
  useEffect(() => {
    const savedSub = localStorage.getItem('@eduflow_final_subjects');
    const savedTsk = localStorage.getItem('@eduflow_final_tasks');
    const savedXp = localStorage.getItem('@eduflow_final_xp');
    if (savedSub) setSubjects(JSON.parse(savedSub));
    if (savedTsk) setTasks(JSON.parse(savedTsk));
    if (savedXp) setXp(parseInt(savedXp));
  }, []);

  useEffect(() => {
    localStorage.setItem('@eduflow_final_subjects', JSON.stringify(subjects));
    localStorage.setItem('@eduflow_final_tasks', JSON.stringify(tasks));
    localStorage.setItem('@eduflow_final_xp', xp.toString());
  }, [subjects, tasks, xp]);

  // --- LÓGICA DE GAMIFICAÇÃO ---
  const addXp = (amount: number) => setXp(prev => Math.max(0, prev + amount));
  const level = Math.floor(xp / 500) + 1;
  const currentXpInLevel = xp % 500;

  // --- LÓGICA DE MOVIMENTAÇÃO E SINCRONIZAÇÃO ---
  const updateTaskStatus = (taskId: string, newStatus: Task['status']) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // Regras de XP por status
    if (newStatus === 'doing' && task.status === 'todo') addXp(20);
    if (newStatus === 'todo' && task.status === 'doing') addXp(-20);
    if (newStatus === 'done' && task.status !== 'done') addXp(50);
    if (newStatus !== 'done' && task.status === 'done') addXp(-50);

    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));

    // Reflete a mudança no Guia de Estudos se for um tópico vinculado
    if (task.isFromGuide) {
      setSubjects(prev => prev.map(s => ({
        ...s, topics: s.topics.map(topic => topic.id === taskId ? { ...topic, learned: newStatus === 'done' } : topic)
      })));
    }
  };

  const toggleGuideTopic = (subjectId: string, topicId: string) => {
    const sub = subjects.find(s => s.id === subjectId);
    const topic = sub?.topics.find(t => t.id === topicId);
    if (!topic) return;

    const isNowLearned = !topic.learned;
    addXp(isNowLearned ? 70 : -70); // 20 de início + 50 de fim

    setSubjects(prev => prev.map(s => s.id === subjectId ? {
      ...s, topics: s.topics.map(t => t.id === topicId ? { ...t, learned: isNowLearned } : t)
    } : s));

    setTasks(prev => prev.map(t => t.id === topicId ? { ...t, status: isNowLearned ? 'done' : 'todo' } : t));
  };

  // --- OPERAÇÕES DE CRUD (CRIAR, LER, ATUALIZAR, DELETAR) ---
  const addTopicToBoth = (subjectId: string) => {
    const text = topicInputs[subjectId];
    if (!text) return;
    const topicId = Date.now().toString();
    const deadlineDate = new Date(); deadlineDate.setDate(deadlineDate.getDate() + 15);

    addXp(10); // Pontos por criação
    setSubjects(prev => prev.map(s => s.id === subjectId ? { ...s, topics: [...s.topics, { id: topicId, title: text, learned: false }] } : s));
    setTasks(prev => [...prev, { id: topicId, title: text, subjectId, status: 'todo', isFromGuide: true, priority: 'Media', deadline: deadlineDate.toISOString().split('T')[0] }]);
    setTopicInputs(prev => ({ ...prev, [subjectId]: '' }));
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle || !taskSubjectId) return;

    if (editingTaskId) {
      setTasks(prev => prev.map(t => t.id === editingTaskId ? { ...t, title: taskTitle, subjectId: taskSubjectId, priority: taskPriority, deadline: taskDeadline || undefined } : t));
      // Sincroniza alteração de título de volta para o Guia
      setSubjects(prev => prev.map(s => ({
        ...s, topics: s.topics.map(topic => topic.id === editingTaskId ? { ...topic, title: taskTitle } : topic)
      })));
      setEditingTaskId(null);
    } else {
      const newTask: Task = { id: Date.now().toString(), title: taskTitle, subjectId: taskSubjectId, status: 'todo', priority: taskPriority, deadline: taskDeadline || undefined };
      setTasks(prev => [...prev, newTask]);
      addXp(10);
    }
    setTaskTitle(''); setTaskDeadline(''); setIsTaskModalOpen(false);
  };

  const deleteTask = (taskId: string) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    let penalty = -10;
    if (task.status === 'doing') penalty -= 20;
    if (task.status === 'done') penalty -= 70;
    addXp(penalty);
    setTasks(prev => prev.filter(t => t.id !== taskId));
    setSubjects(prev => prev.map(s => ({ ...s, topics: s.topics.filter(t => t.id !== taskId) })));
  };

  const deleteSubject = (id: string) => {
    if(confirm('Isso removerá a matéria e todas as pontuações vinculadas. Continuar?')) {
      const sub = subjects.find(s => s.id === id);
      if (!sub) return;
      let penalty = 0;
      sub.topics.forEach(t => { penalty += 10; if (t.learned) penalty += 70; });
      tasks.filter(t => t.subjectId === id && !t.isFromGuide).forEach(t => { penalty += 10; if (t.status === 'doing') penalty += 20; if (t.status === 'done') penalty += 70; });
      addXp(-penalty);
      setSubjects(prev => prev.filter(s => s.id !== id));
      setTasks(prev => prev.filter(t => t.subjectId !== id));
    }
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName) return;
    const newId = Date.now().toString();
    const newSub = { id: newId, name: newSubjectName, topics: [], links: [] };
    setSubjects(prev => [...prev, newSub]);
    setNewSubjectName('');
    if (isQuickSubjectMode) { setTaskSubjectId(newId); setIsQuickSubjectMode(false); } 
    else { setIsSubjectModalOpen(false); }
  };

  const addLinkToSubject = (subjectId: string) => {
    const label = prompt('Nome do link (ex: GitHub):');
    const url = prompt('URL do link:');
    if (label && url) setSubjects(prev => prev.map(s => s.id === subjectId ? { ...s, links: [...(s.links || []), { id: Date.now().toString(), label, url }] } : s));
  };

  // --- COMPONENTES DE UI ---
  const MiniCalendar = () => {
    const today = new Date();
    const [currentDate, setCurrentDate] = useState(new Date());
    const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const dInM = (m: number, y: number) => new Date(y, m + 1, 0).getDate();
    const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= dInM(currentDate.getMonth(), currentDate.getFullYear()); i++) days.push(i);

    return (
      <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm text-slate-900 w-full">
        <div className="flex justify-between items-center mb-6 px-2">
          <h3 className="font-black uppercase text-[10px] tracking-widest">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</h3>
          <div className="flex gap-2">
            <button onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() - 1)))} className="p-1 hover:bg-slate-50 rounded-lg"><ChevronLeft size={16}/></button>
            <button onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() + 1)))} className="p-1 hover:bg-slate-50 rounded-lg"><ChevronRight size={16}/></button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {["D", "S", "T", "Q", "Q", "S", "S"].map(d => <span key={d} className="text-[10px] font-black text-slate-300 pb-2">{d}</span>)}
          {days.map((day, idx) => {
            if (day === null) return <div key={idx}></div>;
            const dStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
            const hasT = tasks.some(t => t.deadline === dStr && t.status !== 'done');
            const isT = today.getDate() === day && today.getMonth() === currentDate.getMonth() && today.getFullYear() === currentDate.getFullYear();
            return <div key={idx} className={`relative h-8 flex items-center justify-center text-xs font-bold rounded-lg ${isT ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-50'}`}>{day}{hasT && <span className={`absolute bottom-1 w-1 h-1 rounded-full ${isT ? 'bg-white' : 'bg-rose-500'}`}></span>}</div>;
          })}
        </div>
      </div>
    );
  };

  const Sidebar = () => (
    <aside className={`${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} fixed lg:sticky top-0 left-0 w-72 bg-white border-r border-slate-200 p-8 flex flex-col gap-6 h-screen z-50 transition-transform duration-300`}>
      <div className="flex items-center justify-between lg:justify-start gap-3 mb-2">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2.5 rounded-2xl text-white shadow-lg"><BookOpen size={24} /></div>
          <h1 className="text-xl font-black tracking-tighter text-slate-900">EduFlow</h1>
        </div>
        <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-2 text-slate-400 hover:bg-slate-50 rounded-xl"><X size={24}/></button>
      </div>
      
      <div className="bg-slate-900 p-6 rounded-[2rem] text-white relative overflow-hidden">
         <div className="flex justify-between items-center mb-2 text-white"><span className="text-[10px] font-black uppercase text-indigo-400">Nível {level}</span><Zap size={14} className="text-amber-400" /></div>
         <div className="text-2xl font-black mb-2 text-white">{xp} XP</div>
         <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden"><div className="bg-indigo-500 h-full transition-all duration-500" style={{ width: `${(currentXpInLevel / 500) * 100}%` }}></div></div>
      </div>

      <nav className="flex flex-col gap-1">
        <button onClick={() => { setActiveTab('home'); setIsSidebarOpen(false); }} className={`flex items-center gap-4 px-6 py-4 rounded-2xl font-bold text-sm ${activeTab === 'home' ? 'bg-indigo-600 text-white shadow-xl' : 'text-slate-400 hover:bg-slate-50'}`}><Home size={20}/> Início</button>
        <button onClick={() => { setActiveTab('board'); setIsSidebarOpen(false); }} className={`flex items-center gap-4 px-6 py-4 rounded-2xl font-bold text-sm ${activeTab === 'board' ? 'bg-indigo-600 text-white shadow-xl' : 'text-slate-400 hover:bg-slate-50'}`}><LayoutDashboard size={20}/> Quadro de Tarefas</button>
        <button onClick={() => { setActiveTab('guide'); setIsSidebarOpen(false); }} className={`flex items-center gap-4 px-6 py-4 rounded-2xl font-bold text-sm ${activeTab === 'guide' ? 'bg-indigo-600 text-white shadow-xl' : 'text-slate-400 hover:bg-slate-50'}`}><Map size={20}/> Guia de Estudos</button>
      </nav>

      <div className="mt-auto bg-indigo-50 p-6 rounded-[2rem] border border-indigo-100">
         <p className="text-[9px] font-black uppercase text-indigo-400 mb-3 tracking-widest flex items-center gap-2"><Timer size={12}/> Foco Ativo</p>
         <div className="text-3xl font-black text-indigo-900 mb-4 tracking-tighter">{String(pomodoro.minutes).padStart(2, '0')}:{String(pomodoro.seconds).padStart(2, '0')}</div>
         <div className="flex gap-2">
            <button onClick={() => setPomodoro(p => ({ ...p, isActive: !p.isActive }))} className={`flex-1 p-3 rounded-xl flex items-center justify-center transition-all ${pomodoro.isActive ? 'bg-rose-500 text-white' : 'bg-indigo-600 text-white'}`}>{pomodoro.isActive ? <Pause size={18}/> : <Play size={18}/>}</button>
            <button onClick={() => setPomodoro({ minutes: 25, seconds: 0, isActive: false })} className="p-3 bg-white border border-indigo-200 text-indigo-400 rounded-xl hover:bg-indigo-100"><RotateCcw size={18}/></button>
         </div>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-['Inter'] text-slate-900">
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between z-40">
        <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-slate-600 hover:bg-slate-50 rounded-xl transition-all"><Menu size={24}/></button>
        <div className="flex items-center gap-2">
          <span className="font-black text-lg tracking-tighter">EduFlow</span>
          <div className="bg-indigo-600 p-1.5 rounded-lg text-white"><BookOpen size={18} /></div>
        </div>
      </div>

      <Sidebar />

      {isSidebarOpen && <div onClick={() => setIsSidebarOpen(false)} className="lg:hidden fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40"></div>}

      <main className="flex-1 p-4 sm:p-6 lg:p-12 overflow-y-auto h-screen mt-16 lg:mt-0">
        {activeTab === 'home' && (
          <div className="max-w-6xl mx-auto animate-in fade-in duration-500">
             <header className="mb-8 lg:mb-10 text-slate-900"><h2 className="text-3xl lg:text-4xl font-black tracking-tighter text-slate-900 text-center lg:text-left">Dashboard</h2></header>
             
             <div className="bg-slate-900 p-6 lg:p-10 rounded-[2rem] lg:rounded-[3rem] text-white shadow-2xl relative overflow-hidden mb-8">
                <p className="text-xl lg:text-3xl font-bold italic text-slate-100 leading-snug text-center lg:text-left relative z-10">
                  "A organização é o atalho para o sucesso."
                </p>
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full -mr-16 -mt-16 blur-3xl"></div>
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                <div className="lg:col-span-1 space-y-6 lg:space-y-8">
                   <MiniCalendar />
                   <div className="bg-white p-8 lg:p-10 rounded-[2rem] lg:rounded-[2.5rem] border border-slate-200 shadow-sm flex flex-col items-center">
                    <div className="flex items-center gap-2 mb-6 self-start text-slate-800"><TrendingDown className="text-indigo-600" size={20} /><h3 className="font-black uppercase text-xs tracking-widest text-slate-400 text-[10px]">Progresso Geral</h3></div>
                    <div className="relative w-32 lg:w-40 h-32 lg:h-40 text-slate-900">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-100" />
                        <circle 
                          cx="50" cy="50" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" 
                          strokeDasharray="251.2" 
                          strokeDashoffset={251.2 - (251.2 * (tasks.filter(t=>t.status==='done').length / (tasks.length||1)))} 
                          className="text-indigo-600 transition-all duration-1000" 
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xl lg:text-3xl font-black">
                          {Math.round((tasks.filter(t=>t.status==='done').length / (tasks.length||1))*100)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-2 space-y-6 lg:mt-0">
                   <div className="bg-white p-6 lg:p-8 rounded-[2rem] lg:rounded-[2.5rem] border border-slate-200 shadow-sm text-slate-900 h-full">
                      <h3 className="font-black uppercase text-[10px] tracking-widest mb-6 text-slate-900 flex items-center gap-2"><Clock size={14} className="text-indigo-600"/> Próximos Prazos</h3>
                      <div className="space-y-4">
                         {tasks.filter(t => t.deadline && t.status !== 'done').sort((a,b) => (a.deadline||'').localeCompare(b.deadline||'')).slice(0, 6).map(t => (
                           <div key={t.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                             <div><p className="text-sm font-bold truncate max-w-[120px] sm:max-w-none">{t.title}</p><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{subjects.find(s=>s.id===t.subjectId)?.name}</p></div>
                             <span className="bg-rose-50 text-rose-500 px-2 lg:px-3 py-1 rounded-lg text-[9px] lg:text-[10px] font-black">{t.deadline?.split('-').reverse().join('/')}</span>
                           </div>
                         ))}
                         {tasks.filter(t => t.deadline && t.status !== 'done').length === 0 && <div className="flex flex-col items-center justify-center py-20 text-slate-300"><CheckCircle2 size={40} className="mb-2 opacity-20"/><p className="text-sm font-medium">Tudo em dia!</p></div>}
                      </div>
                   </div>
                </div>
             </div>
          </div>
        )}

        {activeTab === 'board' && (
          <div className="animate-in fade-in duration-500 text-slate-900">
            <header className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-6 mb-10 text-slate-900">
              <div className="flex flex-col sm:flex-row items-center gap-4 lg:gap-6"><h2 className="text-3xl font-black tracking-tighter">Quadro</h2><div className="flex bg-white p-1 rounded-xl border border-slate-200"><button onClick={() => setFilter('all')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${filter === 'all' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-400'}`}>Todos</button><button onClick={() => setFilter('Alta')} className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${filter === 'Alta' ? 'bg-rose-500 text-white shadow-sm' : 'text-slate-400'}`}>Urgente 🔥</button></div></div>
              <button onClick={() => { setEditingTaskId(null); setTaskTitle(''); setTaskDeadline(''); setIsTaskModalOpen(true); }} className="w-full lg:w-auto bg-slate-900 text-white px-6 py-4 lg:py-3 rounded-2xl font-black text-xs hover:bg-indigo-600 transition-all flex items-center justify-center gap-2 shadow-lg"><Plus size={18}/> NOVA TAREFA</button>
            </header>
            <div className="flex flex-col lg:flex-row gap-6 pb-10">
              {['todo', 'doing', 'done'].map(status => (
                <div key={status} className="flex-1 min-w-0 lg:min-w-[320px] flex flex-col gap-4 text-slate-900">
                  <div className={`p-4 bg-white rounded-2xl border-b-4 ${status === 'todo' ? 'border-indigo-500' : status === 'doing' ? 'border-amber-500' : 'border-emerald-500'} shadow-sm font-black text-[10px] uppercase text-slate-700`}>{status === 'todo' ? '📌 A Fazer' : status === 'doing' ? '🔥 Fazendo' : '✅ Feito'}</div>
                  <div className="min-h-0 lg:min-h-[60vh] space-y-3">
                  {tasks.filter(t => (filter === 'all' ? true : t.priority === filter) && t.status === status).map(task => (
                    <div key={task.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm group">
                      <div className="flex justify-between items-start mb-2"><span className="text-[9px] font-black text-slate-400 uppercase tracking-widest truncate max-w-[120px]">{subjects.find(s => s.id === task.subjectId)?.name || 'Geral'}</span><div className="flex gap-1">{task.deadline === new Date().toISOString().split('T')[0] && task.status !== 'done' && (<span className="text-[8px] bg-rose-500 text-white px-1.5 py-0.5 rounded font-black flex items-center gap-1 animate-pulse"><AlertCircle size={8}/> HOJE!</span>)}{task.isFromGuide && <span className="text-[8px] bg-indigo-50 text-indigo-400 px-1.5 py-0.5 rounded font-black">GUIA</span>}</div></div>
                      <p className="font-bold text-slate-800 text-sm mb-4 leading-tight whitespace-pre-wrap">{task.title}</p>
                      <div className="flex items-center justify-between text-slate-900">
                         <div className="flex flex-wrap gap-1.5">
                            {status === 'todo' && <button onClick={() => updateTaskStatus(task.id, 'doing')} className="bg-indigo-600 text-white px-3 py-2 rounded-lg text-[9px] font-black uppercase flex items-center gap-1.5 shadow-sm active:scale-95"><Play size={10}/> Começar</button>}
                            {status === 'doing' && <><button onClick={() => updateTaskStatus(task.id, 'todo')} className="bg-slate-100 text-slate-500 px-3 py-2 rounded-lg hover:bg-slate-200 flex items-center gap-1.5 text-[9px] font-black uppercase"><ArrowLeft size={10}/> Pausar</button><button onClick={() => updateTaskStatus(task.id, 'done')} className="bg-emerald-500 text-white px-3 py-2 rounded-lg hover:bg-emerald-600 flex items-center gap-1.5 text-[9px] font-black uppercase shadow-sm"><CheckCircle2 size={10}/> Concluir</button></>}
                            {status === 'done' && <button onClick={() => updateTaskStatus(task.id, 'doing')} className="bg-slate-100 text-slate-400 px-3 py-2 rounded-lg text-[9px] font-black uppercase flex items-center gap-1.5 active:scale-95"><RotateCcw size={10}/> Reabrir</button>}
                         </div>
                         <div className="flex gap-1.5 transition-all">
                            <button onClick={() => { setEditingTaskId(task.id); setTaskTitle(task.title); setTaskSubjectId(task.subjectId); setTaskPriority(task.priority); setTaskDeadline(task.deadline || ''); setIsTaskModalOpen(true); }} className="p-2 text-slate-300 hover:text-indigo-600 transition-all"><Edit2 size={14}/></button>
                            <button onClick={() => deleteTask(task.id)} className="p-2 text-slate-300 hover:text-red-500 transition-all"><Trash2 size={14}/></button>
                         </div>
                      </div>
                    </div>
                  ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'guide' && (
          <div className="max-w-5xl mx-auto animate-in fade-in duration-500 text-slate-900">
            <header className="flex flex-col sm:flex-row justify-between items-center gap-6 mb-10 text-slate-900"><h2 className="text-3xl font-black tracking-tighter">Guia de Estudos</h2><button onClick={() => setIsSubjectModalOpen(true)} className="w-full sm:w-auto bg-indigo-600 text-white px-6 py-4 lg:py-3 rounded-2xl font-black text-xs hover:bg-indigo-700 shadow-lg flex items-center justify-center gap-2 transition-all"><Plus size={18}/> NOVA MATÉRIA</button></header>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 text-slate-900 text-slate-900">
              {subjects.map(s => (
                <div key={s.id} className="bg-white rounded-[2rem] border border-slate-200 shadow-sm flex flex-col group">
                  <div className="p-6 lg:p-8 bg-slate-50 border-b border-slate-200 flex justify-between items-center text-slate-900 text-slate-900"><h3 className="font-black text-slate-800 tracking-tight">{s.name}</h3><button onClick={() => deleteSubject(s.id)} className="text-slate-200 hover:text-red-500 transition-colors lg:opacity-0 lg:group-hover:opacity-100"><Trash2 size={18}/></button></div>
                  <div className="p-6 lg:p-8 space-y-6">
                    <div className="space-y-2">
                       {s.topics.map(topic => (
                         <div key={topic.id} className="group/topic flex items-center gap-2">
                           <button onClick={() => toggleGuideTopic(s.id, topic.id)} className={`flex-1 flex items-center justify-between p-4 rounded-xl border transition-all ${topic.learned ? 'bg-emerald-50 border-emerald-100 opacity-60' : 'bg-white border-slate-100 hover:border-indigo-200 shadow-sm'}`}><span className={`text-sm font-bold whitespace-pre-wrap ${topic.learned ? 'text-emerald-700 line-through' : 'text-slate-700'}`}>{topic.title}</span>{topic.learned ? <CheckCircle2 size={18} className="text-emerald-500" /> : <div className="w-5 h-5 rounded-full border-2 border-slate-100"/>}</button>
                           <div className="flex flex-col gap-1 lg:opacity-0 lg:group-hover/topic:opacity-100 transition-all text-slate-900">
                              <button onClick={() => { const n = prompt('Título:', topic.title); if(n) { setSubjects(prev => prev.map(sub => sub.id === s.id ? {...sub, topics: sub.topics.map(t => t.id === topic.id ? {...t, title: n} : t)} : sub)); setTasks(prev => prev.map(t => t.id === topic.id ? {...t, title: n} : t)); } }} className="p-2 text-slate-300 hover:text-indigo-600 transition-all"><Edit2 size={12}/></button>
                              <button onClick={() => { let p = -10; if(topic.learned) p -= 70; addXp(p); setSubjects(prev => prev.map(sub => sub.id === s.id ? { ...sub, topics: sub.topics.filter(t => t.id !== topic.id) } : sub)); setTasks(prev => prev.filter(t => t.id !== topic.id)); }} className="p-2 text-slate-200 hover:text-red-500 transition-all"><Trash2 size={12}/></button>
                           </div>
                         </div>
                       ))}
                       <div className="flex gap-2 text-slate-900"><input className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:border-indigo-500" placeholder="Novo tópico..." value={topicInputs[s.id] || ''} onChange={e => setTopicInputs({...topicInputs, [s.id]: e.target.value})} onKeyPress={e => e.key === 'Enter' && addTopicToBoth(s.id)} /><button onClick={() => addTopicToBoth(s.id)} className="bg-slate-900 text-white p-3 rounded-xl hover:bg-indigo-600 transition-all"><Plus size={18}/></button></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {isTaskModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 text-slate-900">
          <div className="bg-white w-full max-w-sm rounded-[2rem] p-6 lg:p-10 shadow-2xl relative">
            <button onClick={() => setIsTaskModalOpen(false)} className="absolute top-6 right-6 text-slate-300 hover:text-slate-500"><X size={24} /></button>
            <h2 className="text-2xl font-black mb-6 tracking-tighter text-center">{editingTaskId ? 'Editar Tarefa' : 'Nova Tarefa'}</h2>
            <form onSubmit={isQuickSubjectMode ? handleAddSubject : handleSaveTask} className="space-y-5">
              {!isQuickSubjectMode ? (
                <>
                  <input autoFocus className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl p-4 outline-none focus:border-indigo-500 font-bold text-slate-700 text-sm" placeholder="O que fazer?" value={taskTitle} onChange={e => setTaskTitle(e.target.value)} required />
                  <div className="space-y-1 text-slate-900"><div className="flex justify-between items-center mb-1 text-[9px] font-black text-slate-400 uppercase tracking-widest text-slate-900"><span>Matéria</span><button type="button" onClick={() => setIsQuickSubjectMode(true)} className="text-indigo-600 hover:underline transition-all font-bold uppercase">+ NOVA</button></div>
                    <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl p-4 outline-none focus:border-indigo-500 font-bold text-slate-700 text-sm" value={taskSubjectId} onChange={e => setTaskSubjectId(e.target.value)} required>
                      {subjects.length === 0 ? <option value="">Cadastre uma matéria no Guia!</option> : <><option value="" disabled>Selecione a matéria</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</>}
                    </select></div>
                  <div className="space-y-1"><label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1 text-slate-900">Prioridade</label><div className="flex gap-2">{['Baixa', 'Media', 'Alta'].map(p => <button key={p} type="button" onClick={() => setTaskPriority(p as any)} className={`flex-1 py-3 rounded-xl text-[10px] font-bold uppercase transition-all ${taskPriority === p ? 'bg-slate-900 text-white shadow-md' : 'bg-slate-100 text-slate-400'}`}>{p}</button>)}</div></div>
                  <input type="date" className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl p-4 outline-none focus:border-indigo-500 font-bold text-slate-700 text-sm" value={taskDeadline} onChange={e => setTaskDeadline(e.target.value)} />
                  <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-black text-xs hover:bg-indigo-700 transition-all uppercase tracking-widest shadow-lg mt-2 shadow-indigo-100">Confirmar</button>
                </>
              ) : (
                <div className="space-y-4"><input autoFocus className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl p-4 outline-none focus:border-indigo-500 font-bold text-slate-700 text-sm" placeholder="Nome da Matéria" value={newSubjectName} onChange={e => setNewSubjectName(e.target.value)} required /><div className="flex gap-2"><button type="button" onClick={() => setIsQuickSubjectMode(false)} className="flex-1 bg-slate-100 text-slate-500 py-4 rounded-xl font-black text-[10px] uppercase">Voltar</button><button type="submit" className="flex-[2] bg-indigo-600 text-white py-4 rounded-xl font-black text-[10px] uppercase shadow-lg">Confirmar</button></div></div>
              )}
            </form>
          </div>
        </div>
      )}

      {isSubjectModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 text-slate-900">
          <div className="bg-white w-full max-w-sm rounded-[2rem] p-6 lg:p-10 shadow-2xl relative">
            <button onClick={() => setIsSubjectModalOpen(false)} className="absolute top-6 right-6 text-slate-300 hover:text-slate-500"><X size={24} /></button>
            <h2 className="text-2xl font-black mb-6 tracking-tighter text-center">Nova Matéria</h2>
            <form onSubmit={handleAddSubject} className="space-y-4">
              <input autoFocus className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl p-4 outline-none focus:border-indigo-500 font-bold text-slate-700 text-sm" placeholder="Ex: Banco de Dados" value={newSubjectName} onChange={e => setNewSubjectName(e.target.value)} required />
              <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-black text-xs hover:bg-indigo-700 transition-all uppercase tracking-widest shadow-xl">Criar Matéria</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
