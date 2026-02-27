// JADWAL TETAP (HH:mm)
const JADWAL_SHOLAT = [
    { id: 'sahur', name: 'Sahur', time: '05:12' },
    { id: 'subuh', name: 'Subuh', time: '05:29' },
    { id: 'dzuhur', name: 'Dzuhur', time: '12:48' },
    { id: 'ashar', name: 'Ashar', time: '16:05' },
    { id: 'maghrib', name: 'Maghrib/Buka', time: '18:48' },
    { id: 'isya', name: 'Isya/Tarawih', time: '19:57' }
];

// OTOMATIS TAMBAH NGAJI (+20 Menit)
const JADWAL_FULL = [...JADWAL_SHOLAT];
JADWAL_SHOLAT.forEach(s => {
    if(s.id !== 'sahur') {
        const [h, m] = s.time.split(':');
        let nM = parseInt(m) + 20; let nH = parseInt(h);
        if(nM >= 60) { nM -= 60; nH += 1; }
        const tNgaji = `${String(nH).padStart(2,'0')}:${String(nM).padStart(2,'0')}`;
        JADWAL_FULL.push({ id: 'ngaji_'+s.id, name: 'Ngaji (Ba\'da ' + s.name + ')', time: tNgaji, isNgaji: true });
    }
});

let logs = JSON.parse(localStorage.getItem('ramadan_aceh_vFinal')) || [];
let currentPopupActive = null; 

function startApp() {
    document.getElementById('bootScreen').style.display = 'none';
    const audio = document.getElementById('alarmSound');
    audio.play().then(() => { audio.pause(); audio.currentTime = 0; });
    init();
}

function init() {
    updateUI();
    setInterval(engine, 1000); // Cek setiap detik (Wajib)
}

function engine() {
    const now = new Date();
    const today = now.toLocaleDateString('id-ID');
    
    document.getElementById('clock').innerText = now.toLocaleTimeString('id-ID', { hour12: false });
    document.getElementById('liveDate').innerText = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });

    JADWAL_FULL.forEach(item => {
        const [schH, schM] = item.time.split(':');
        const targetDate = new Date();
        targetDate.setHours(parseInt(schH), parseInt(schM), 0, 0);

        const diffMinutes = (now - targetDate) / (1000 * 60);
        const alreadyLogged = logs.find(l => l.kegiatan === item.name && l.tanggal === today);

        // LOGIKA 1: MUNCULKAN POPUP JIKA WAKTUNYA TIBA (Toleransi 10 Menit)
        if (diffMinutes >= 0 && diffMinutes < 10 && !alreadyLogged) {
            if (currentPopupActive !== item.name) {
                showAbsen(item);
            }
        }

        // LOGIKA 2: OTOMATIS ALFA JIKA LEBIH DARI 10 MENIT BELUM ABSEN
        if (diffMinutes >= 10 && !alreadyLogged) {
            saveEntry(item.name, 'ALFA (OTOMATIS)', 0);
            if (currentPopupActive === item.name) {
                document.getElementById('absenBox').classList.add('hidden');
                document.getElementById('alarmSound').pause();
                currentPopupActive = null;
            }
        }
    });
}

function showAbsen(item) {
    currentPopupActive = item.name;
    document.getElementById('targetName').innerText = item.name;
    document.getElementById('badgeType').innerText = item.isNgaji ? "Waktu Mengaji" : "Waktu Ibadah";
    document.getElementById('absenBox').classList.remove('hidden');
    
    const audio = document.getElementById('alarmSound');
    audio.currentTime = 0;
    audio.play().catch(() => {});
}

function recordAbsen(choice) {
    const status = choice === 'YA' ? 'DIAMALKAN' : 'TIDAK DIAMALKAN';
    const points = choice === 'YA' ? 100 : 0;
    saveEntry(currentPopupActive, status, points);
    
    document.getElementById('absenBox').classList.add('hidden');
    document.getElementById('alarmSound').pause();
    currentPopupActive = null;
}

function saveEntry(kegiatan, status, point) {
    const now = new Date();
    const today = now.toLocaleDateString('id-ID');
    
    if (logs.find(l => l.kegiatan === kegiatan && l.tanggal === today)) return;

    logs.unshift({ 
        kegiatan, tanggal: today, 
        jam: now.toLocaleTimeString('id-ID', { hour12: false }), 
        status, point 
    });
    localStorage.setItem('ramadan_aceh_vFinal', JSON.stringify(logs));
    updateUI();
}

function updateUI() {
    const sorted = [...JADWAL_FULL].sort((a,b) => a.time.localeCompare(b.time));
    document.getElementById('scheduleGrid').innerHTML = sorted.map(j => `
        <div class="glass p-3 text-center ${j.isNgaji ? 'bg-emerald-900/20' : 'bg-slate-800/40'}">
            <p class="text-[7px] font-bold text-slate-500 uppercase tracking-tighter">${j.name}</p>
            <p class="text-sm font-800 text-white">${j.time}</p>
        </div>
    `).join('');

    const logList = document.getElementById('logList');
    logList.innerHTML = logs.length === 0 ? `<p class="text-center text-slate-500 text-[10px] py-10 italic">Belum ada riwayat.</p>` : 
    logs.map(l => `
        <div class="flex justify-between items-center bg-white/5 p-3 rounded-2xl border border-white/5">
            <div><p class="text-xs font-bold text-slate-200">${l.kegiatan}</p><p class="text-[9px] text-slate-500">${l.tanggal} | ${l.jam}</p></div>
            <div class="status-badge ${l.status === 'DIAMALKAN' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}">${l.status}</div>
        </div>
    `).join('');

    if (logs.length > 0) {
        const total = logs.reduce((acc, curr) => acc + curr.point, 0);
        document.getElementById('totalScore').innerText = Math.round(total / logs.length) + "%";
    }
}

function toggleTutorial() {
    const c = document.getElementById('tutorialContent');
    document.getElementById('tutorArrow').classList.toggle('rotate-180');
    c.classList.toggle('hidden');
}

function resetData() { if(confirm("Hapus semua riwayat?")) { localStorage.clear(); location.reload(); } }

function syncAllToCalendar() {
    const linkWeb = window.location.href; 
    let ics = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//RamadanPro//AcehUtara//ID\n";
    for (let i = 0; i < 30; i++) {
        JADWAL_FULL.forEach(j => {
            const date = new Date(); date.setDate(date.getDate() + i);
            const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');
            const timeClean = j.time.replace(':', '') + "00";
            ics += `BEGIN:VEVENT\nSUMMARY:${j.name}\nDTSTART:${dateStr}T${timeClean}\nDTEND:${dateStr}T${timeClean}\nDESCRIPTION:Klik untuk absen: ${linkWeb}\nBEGIN:VALARM\nTRIGGER:-PT0M\nACTION:DISPLAY\nEND:VALARM\nEND:VEVENT\n`;
        });
    }
    ics += "END:VCALENDAR";
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'ramadan_pro.ics'; a.click();
}