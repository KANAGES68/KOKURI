document.addEventListener('DOMContentLoaded', () => {
    let studentList = [];
    let savedRecords = JSON.parse(localStorage.getItem('student_pencapaian_2026')) || [];
    let recordCounter = savedRecords.length > 0 ? Math.max(...savedRecords.map(r => r.bil)) + 1 : 1;
    let editIndex = -1;

    // 0. Unified Student Data Sync
    let fullStudentData = [];
    const storedData = localStorage.getItem('student_data_2026');
    let parsedData = null;
    try { parsedData = storedData ? JSON.parse(storedData) : null; } catch (e) { }

    if (parsedData && parsedData.length > 0) {
        fullStudentData = parsedData;
        populateClassFilter(fullStudentData);
        populateStudentDatalist(fullStudentData);
    } else if (typeof studentData !== 'undefined' && studentData.length > 0) {
        // --- AUTO-SEED LOGIC for New Users ---
        console.log('New user detected or empty database in Pencapaian. Seeding student data.');
        fullStudentData = studentData;
        localStorage.setItem('student_data_2026', JSON.stringify(fullStudentData));
        if (window.SyncService) SyncService.push('student_data_2026');
        populateClassFilter(fullStudentData);
        populateStudentDatalist(fullStudentData);
    }

    const STORAGE_KEY = 'student_pencapaian_2026';
    const DRAFT_KEY = 'student_pencapaian_draft_2026';

    function populateClassFilter(data) {
        const filter = document.getElementById('filter_kelas_murid');
        if (!filter) return;
        const classes = [...new Set(data.map(s => s.kelas))].sort();
        classes.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.innerText = c;
            filter.appendChild(opt);
        });
    }

    function populateStudentDatalist(data, selectedClass = '') {
        const datalist = document.getElementById('student_list');
        if (!datalist) return;
        datalist.innerHTML = '';
        const filtered = selectedClass ? data.filter(s => s.kelas === selectedClass) : data;
        filtered.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.nama;
            opt.innerText = `${s.nama} (${s.kelas})`;
            datalist.appendChild(opt);
        });
    }

    // Handle class filter change
    document.getElementById('filter_kelas_murid').addEventListener('change', (e) => {
        populateStudentDatalist(fullStudentData, e.target.value);
    });

    // Handle name selection to auto-fill class
    document.getElementById('temp_nama').addEventListener('input', (e) => {
        const name = e.target.value;
        const student = fullStudentData.find(s => s.nama === name);
        if (student) {
            document.getElementById('temp_kelas').value = student.kelas;
        }
    });





    // Elements
    const addStudentBtn = document.getElementById('addStudentBtn');
    const studentListContainer = document.getElementById('studentListContainer');
    const addRecordBtn = document.getElementById('addRecordBtn');
    const tableBody = document.getElementById('tableBody');
    const pdfBtn = document.getElementById('btnSavePDF');
    const clearBtn = document.getElementById('btnClearAll');
    const exportBtn = document.getElementById('btnExportExcel');

    // Inputs
    const inputs = {
        tarikh: document.getElementById('input_tarikh'),
        acara: document.getElementById('input_acara'),
        guruPengiring: document.getElementById('input_guru_pengiring'),
        peringkat: document.getElementById('input_peringkat'),
        pencapaianUmum: document.getElementById('input_pencapaian_umum'),

        // Student Temp Inputs
        tempNama: document.getElementById('temp_nama'),
        tempKelas: document.getElementById('temp_kelas'),
        tempPencapaian: document.getElementById('temp_pencapaian'),
        kategori: document.getElementById('input_kategori')
    };

    // Checkbox Logic for Guru Pengiring
    const guruCheckboxes = document.querySelectorAll('#guru_checkboxes input[type="checkbox"]');
    guruCheckboxes.forEach(cb => {
        cb.addEventListener('change', () => {
            const selected = Array.from(guruCheckboxes)
                .filter(i => i.checked)
                .map(i => i.value);
            inputs.guruPengiring.value = selected.join(', ');
        });
    });

    // Optional: Update checkboxes if textarea is edited manually
    inputs.guruPengiring.addEventListener('input', () => {
        const val = inputs.guruPengiring.value.toUpperCase();
        guruCheckboxes.forEach(cb => {
            cb.checked = val.includes(cb.value.toUpperCase());
        });
    });

    // Load initial records
    const renderTable = () => {
        tableBody.innerHTML = '';
        if (savedRecords.length === 0) return;

        // 1. Flatten achievements with reference to original record
        let flatAchievements = [];
        savedRecords.forEach((record, recordIdx) => {
            record.students.forEach((student, studentIdx) => {
                flatAchievements.push({
                    student: student,
                    record: record,
                    recordIdx: recordIdx,
                    studentIdx: studentIdx
                });
            });
        });

        // 2. Group by Student Name + Class
        const grouped = {};
        flatAchievements.forEach(item => {
            const key = `${item.student.nama}|${item.student.kelas}`;
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(item);
        });

        // 3. Render grouped results
        let studentBil = 1;
        Object.keys(grouped).forEach(studentKey => {
            const achievements = grouped[studentKey];
            const rowSpan = achievements.length;
            const representative = achievements[0].student;

            achievements.forEach((item, index) => {
                const tr = document.createElement('tr');

                if (index === 0) {
                    // Bil
                    const tdBil = document.createElement('td');
                    tdBil.rowSpan = rowSpan;
                    tdBil.innerText = studentBil++;
                    tr.appendChild(tdBil);

                    // Nama
                    const tdNama = document.createElement('td');
                    tdNama.rowSpan = rowSpan;
                    tdNama.className = 'text-left';
                    tdNama.innerText = representative.nama;
                    tr.appendChild(tdNama);

                    // Kelas
                    const tdKelas = document.createElement('td');
                    tdKelas.rowSpan = rowSpan;
                    tdKelas.innerText = representative.kelas;
                    tr.appendChild(tdKelas);
                }

                // Acara
                const tdAcara = document.createElement('td');
                tdAcara.innerText = item.record.acara;
                tr.appendChild(tdAcara);

                // Peringkat
                const tdPeringkat = document.createElement('td');
                tdPeringkat.innerText = item.record.peringkat;
                tr.appendChild(tdPeringkat);

                // Pencapaian
                const tdPencapaian = document.createElement('td');
                tdPencapaian.innerText = item.student.pencapaian;
                tr.appendChild(tdPencapaian);

                // Action
                const tdAction = document.createElement('td');
                tdAction.className = 'action-col action-cell';
                tdAction.innerHTML = `
                    <div style="font-size: 0.65rem; color: var(--primary); font-weight: 800; margin-bottom: 5px; opacity: 0.7;">${item.record.kategori || ''}</div>
                    <button class="action-btn edit-btn" onclick="editRecord(${item.recordIdx})">Edit</button>
                    <button class="action-btn delete-btn" onclick="deleteRecord(${item.recordIdx})">Hapus</button>
                `;
                tr.appendChild(tdAction);

                tableBody.appendChild(tr);
            });
        });
    };

    renderTable();

    // Add Student to Temporary List
    addStudentBtn.addEventListener('click', () => {
        const nama = inputs.tempNama.value.trim();
        const kelas = inputs.tempKelas.value.trim();
        const pencapaian = inputs.tempPencapaian.value.trim() || inputs.pencapaianUmum.value.trim();

        if (!nama || !kelas) {
            alert('Sila isi Nama dan Kelas murid.');
            return;
        }

        studentList.push({ nama, kelas, pencapaian });
        renderStudentList();
        saveDraft();

        // Reset student inputs
        inputs.tempNama.value = '';
        inputs.tempKelas.value = '';
        inputs.tempPencapaian.value = '';
        inputs.tempNama.focus();
    });

    const renderStudentList = () => {
        studentListContainer.innerHTML = '';
        studentList.forEach((s, index) => {
            const div = document.createElement('div');
            div.className = 'student-list-item';
            div.innerHTML = `
                <span>${index + 1}. ${s.nama} (${s.kelas}) - ${s.pencapaian}</span>
                <span class="remove-student" onclick="removeStudent(${index})">X</span>
            `;
            studentListContainer.appendChild(div);
        });
    };

    window.removeStudent = (index) => {
        studentList.splice(index, 1);
        renderStudentList();
        saveDraft();
    };

    // Add Full Record to Main Table or Update Existing
    addRecordBtn.addEventListener('click', () => {
        if (studentList.length === 0) {
            alert('Sila tambah sekurang-kurangnya seorang murid.');
            return;
        }

        const tarikh = inputs.tarikh.value.trim();
        const acara = inputs.acara.value.trim();
        const guruPengiring = inputs.guruPengiring.value.trim();
        const peringkat = inputs.peringkat.value;

        if (!tarikh || !acara) {
            alert('Sila isi Tarikh dan Nama Acara.');
            return;
        }

        const addAction = () => {
            if (editIndex >= 0) {
                // Update existing record
                savedRecords[editIndex].tarikh = tarikh;
                savedRecords[editIndex].acara = acara;
                savedRecords[editIndex].guruPengiring = guruPengiring;
                savedRecords[editIndex].peringkat = peringkat;
                savedRecords[editIndex].kategori = inputs.kategori.value;
                savedRecords[editIndex].students = [...studentList];

                alert('Rekod berjaya dikemaskini.');
            } else {
                // Add new record
                const newRecord = {
                    bil: recordCounter++,
                    tarikh: tarikh,
                    acara: acara,
                    guruPengiring: guruPengiring,
                    peringkat: peringkat,
                    kategori: inputs.kategori.value,
                    students: [...studentList]
                };
                savedRecords.push(newRecord);
                alert('Rekod berjaya ditambah ke jadual.');
            }

            localStorage.setItem('student_pencapaian_2026', JSON.stringify(savedRecords));
            SyncService.push('student_pencapaian_2026');
            renderTable();

            // Clear Form & Reset State
            studentList = [];
            renderStudentList();
            localStorage.removeItem(DRAFT_KEY);

            inputs.tarikh.value = '';
            inputs.acara.value = '';
            inputs.guruPengiring.value = '';
            inputs.pencapaianUmum.value = '';
            inputs.tempNama.value = '';
            inputs.tempKelas.value = '';
            inputs.tempPencapaian.value = '';
            editIndex = -1;
            addRecordBtn.innerText = 'TAMBAH REKOD KE JADUAL UTAMA';

            // Reset class filter
            const classFilter = document.getElementById('filter_kelas_murid');
            if (classFilter) {
                classFilter.value = '';
                populateStudentDatalist(fullStudentData);
            }

            // Uncheck all checkboxes
            guruCheckboxes.forEach(cb => cb.checked = false);
        };

        addAction();
    });

    window.editRecord = (index) => {
        const record = savedRecords[index];
        editIndex = index;

        // Populate Form
        inputs.tarikh.value = record.tarikh;
        inputs.acara.value = record.acara;
        inputs.guruPengiring.value = record.guruPengiring;
        inputs.peringkat.value = record.peringkat;
        if (record.kategori) inputs.kategori.value = record.kategori;

        // Populate Student List
        studentList = [...record.students];
        renderStudentList();

        // Update Checkboxes
        const val = record.guruPengiring.toUpperCase();
        guruCheckboxes.forEach(cb => {
            cb.checked = val.includes(cb.value.toUpperCase());
        });

        // Change Button Text
        addRecordBtn.innerText = 'KEMASKINI REKOD';

        // Scroll to top
        document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
    };

    window.deleteRecord = async (index) => {
        const deleteAction = async () => {
            if (confirm('Padam rekod ini?')) {
                savedRecords.splice(index, 1);
                localStorage.setItem('student_pencapaian_2026', JSON.stringify(savedRecords));
                await SyncService.push('student_pencapaian_2026');
                renderTable();
            }
        };

        await deleteAction();
    };

    // Clear All Records
    clearBtn?.addEventListener('click', async () => {
        const clearAction = async () => {
            if (confirm('Adakah anda pasti mahu memadam semua rekod? Tindakan ini tidak boleh diundur.')) {
                savedRecords = [];
                recordCounter = 1;
                await SyncService.remove('student_pencapaian_2026');
                localStorage.removeItem('student_pencapaian_2026');
                renderTable();
                alert('Semua rekod telah dipadam.');
            }
        };

        await clearAction();
    });

    // Export to CSV
    exportBtn?.addEventListener('click', () => {
        if (savedRecords.length === 0) {
            alert('Tiada data untuk dieksport.');
            return;
        }

        let csvContent = "BIL,NAMA MURID,KELAS,ACARA/PROGRAM,PERINGKAT,PENCAPAIAN\n";

        // 1. Flatten achievements with reference to original record
        let flatAchievements = [];
        savedRecords.forEach((record, recordIdx) => {
            record.students.forEach((student, studentIdx) => {
                flatAchievements.push({
                    student: student,
                    record: record,
                    recordIdx: recordIdx,
                    studentIdx: studentIdx
                });
            });
        });

        // 2. Group by Student Name + Class
        const grouped = {};
        flatAchievements.forEach(item => {
            const key = `${item.student.nama}|${item.student.kelas}`;
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(item);
        });

        // 3. Generate CSV rows
        let studentBil = 1;
        Object.keys(grouped).forEach(studentKey => {
            const achievements = grouped[studentKey];
            const representative = achievements[0].student;

            achievements.forEach((item, index) => {
                const row = [
                    index === 0 ? studentBil++ : "",
                    index === 0 ? `"${representative.nama}"` : "",
                    index === 0 ? `"${representative.kelas}"` : "",
                    `"${item.record.acara}"`,
                    `"${item.record.peringkat}"`,
                    `"${item.student.pencapaian}"`
                ];
                csvContent += row.join(",") + "\n";
            });
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "REKOD_PENCAPAIAN_MURID_2026.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    // PDF Generation
    pdfBtn.addEventListener('click', async () => {
        const element = document.getElementById('pencapaian-paper');
        const filename = `REKOD_PENCAPAIAN_MURID_2026.pdf`;

        const opt = {
            margin: 10,
            filename: filename,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        const originalText = pdfBtn.innerText;
        pdfBtn.innerText = 'Menjana PDF...';
        pdfBtn.disabled = true;

        // Hide actions before generating PDF
        const actions = document.querySelectorAll('.action-col, .action-cell');
        actions.forEach(el => el.style.display = 'none');

        try {
            await html2pdf().set(opt).from(element).save();
        } catch (err) {
            console.error(err);
            alert('Ralat PDF');
        } finally {
            pdfBtn.innerText = originalText;
            pdfBtn.disabled = false;
            // Restore actions
            actions.forEach(el => el.style.display = '');
        }
    });

    // Initial Sync and Periodic Auto-Sync
    // --- Draft Logic ---
    const saveDraft = () => {
        const draft = {
            studentList,
            inputs: {
                tarikh: inputs.tarikh.value,
                acara: inputs.acara.value,
                pencapaianUmum: inputs.pencapaianUmum.value,
                peringkat: inputs.peringkat.value,
                guruPengiring: inputs.guruPengiring.value,
                kategori: inputs.kategori.value
            }
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    };

    const loadDraft = () => {
        const saved = localStorage.getItem(DRAFT_KEY);
        if (saved) {
            const draft = JSON.parse(saved);
            studentList = draft.studentList || [];
            renderStudentList();

            if (draft.inputs) {
                Object.keys(draft.inputs).forEach(key => {
                    if (inputs[key]) inputs[key].value = draft.inputs[key];
                });
                // Update guru checkboxes
                const val = inputs.guruPengiring.value.toUpperCase();
                guruCheckboxes.forEach(cb => {
                    cb.checked = val.includes(cb.value.toUpperCase());
                });
            }
        }
    };

    // Listen for input changes
    Object.keys(inputs).forEach(key => {
        inputs[key].addEventListener('input', saveDraft);
    });

    // Initial load
    loadDraft();

    SyncService.startAutoSync(() => {
        const storedData = localStorage.getItem('student_data_2026');
        if (storedData) {
            fullStudentData = JSON.parse(storedData);
            const currentClassFilter = document.getElementById('filter_kelas_murid')?.value || '';
            populateStudentDatalist(fullStudentData, currentClassFilter);
        }
        savedRecords = JSON.parse(localStorage.getItem('student_pencapaian_2026')) || [];
        renderTable();
        console.log("Student Achievements refreshed via Auto-Sync");
    });
});

