Chart.register(ChartDataLabels); // Kích hoạt plugin hiển thị %
let isRegisterMode = false;
let bookings = JSON.parse(localStorage.getItem('homestayData')) || [];
let revChart = null, occChart = null;

// 1. AUTH LOGIC
function switchAuth(isReg) {
    isRegisterMode = isReg;
    document.getElementById('auth-title').innerText = isReg ? "ĐĂNG KÝ" : "ĐĂNG NHẬP";
    document.getElementById('auth-btn').innerText = isReg ? "Tạo Tài Khoản" : "Vào Hệ Thống";
}

function handleAuth() {
    const p = document.getElementById('auth-phone').value, ps = document.getElementById('auth-pass').value;
    let accs = JSON.parse(localStorage.getItem('homestayAccs')) || {"0123":"123"};
    if (isRegisterMode) {
        accs[p] = ps; localStorage.setItem('homestayAccs', JSON.stringify(accs));
        alert("Đăng ký xong!"); switchAuth(false);
    } else {
        if (accs[p] === ps) { sessionStorage.setItem('isLoggedIn', 'true'); showApp(); }
        else alert("Sai thông tin!");
    }
}

// 2. LOGIC TÍNH GIÁ ĐA ĐÊM & THỨ 7
function calcTotal(inD, outD, manualP) {
    let start = new Date(inD), end = new Date(outD);
    let nights = Math.ceil((end - start) / 86400000);
    if (nights <= 0) return { t: 0, n: 0 };
    let total = 0;
    if (manualP > 0) total = manualP * nights;
    else {
        let d = new Date(start);
        for (let i = 0; i < nights; i++) {
            total += (d.getDay() === 6) ? 1500000 : 1200000;
            d.setDate(d.getDate() + 1);
        }
    }
    return { t: total, n: nights };
}

// 3. BOOKING ACTIONS
document.getElementById('bookingForm').onsubmit = function(e) {
    e.preventDefault();
    const idx = parseInt(document.getElementById('editIndex').value);
    const res = calcTotal(document.getElementById('checkIn').value, document.getElementById('checkOut').value, parseFloat(document.getElementById('manualPrice').value));
    if (res.n <= 0) return alert("Ngày trả phòng phải sau ngày nhận!");

    const data = {
        name: document.getElementById('guestName').value,
        phone: document.getElementById('guestPhone').value,
        source: document.getElementById('guestSource').value,
        room: document.getElementById('roomNumber').value,
        in: document.getElementById('checkIn').value,
        out: document.getElementById('checkOut').value,
        manual: parseFloat(document.getElementById('manualPrice').value) || null,
        total: res.t, n: res.n
    };

    if (idx === -1) bookings.push(data); else bookings[idx] = data;
    localStorage.setItem('homestayData', JSON.stringify(bookings));
    this.reset(); document.getElementById('editIndex').value = "-1";
    updateUI(); openTab('report-tab');
};

// 4. HIỂN THỊ & BIỂU ĐỒ %
function updateUI() {
    const filter = document.getElementById('filterSpecificDate').value;
    const tbody = document.querySelector('#bookingTable tbody');
    tbody.innerHTML = '';
    const now = new Date();
    const daysMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const totalCapacity = 10 * daysMonth;

    let revM = 0, nightsM = 0;
    let srcD = { Page:0, Tiktok:0, Booking:0, Airbnb:0, "Giới thiệu":0 };

    bookings.forEach((b, i) => {
        const bIn = new Date(b.in);
        if (bIn.getMonth() === now.getMonth()) {
            revM += b.total; nightsM += b.n;
            srcD[b.source] += b.total;
        }

        let isVisible = filter ? (filter >= b.in && filter < b.out) : (bIn.getMonth() === now.getMonth());
        if (isVisible) {
            tbody.innerHTML += `<tr>
                <td><b>${b.room}</b></td>
                <td>${b.name}</td>
                <td>${b.in.slice(5)}➜${b.out.slice(5)}</td>
                <td>${(b.total/1000).toFixed(0)}k</td>
                <td><button onclick="editB(${i})" class="btn-edit">✎</button> <button onclick="delB(${i})" class="btn-del">✕</button></td>
            </tr>`;
        }
    });

    document.getElementById('totalR').innerText = revM.toLocaleString() + 'đ';
    let rate = Math.round((nightsM / totalCapacity) * 100);
    document.getElementById('totalO').innerText = rate + "%";
    drawCharts(srcD, rate);
}

function drawCharts(src, rate) {
    const pieConfig = {
        plugins: [ChartDataLabels],
        options: { 
            maintainAspectRatio: false,
            plugins: { datalabels: { color: '#fff', formatter: (v, ctx) => {
                let sum = ctx.dataset.data.reduce((a, b) => a + b, 0);
                return sum > 0 ? (v * 100 / sum).toFixed(0) + "%" : "";
            } } }
        }
    };

    if(revChart) revChart.destroy();
    revChart = new Chart(document.getElementById('revenuePie'), {
        type: 'pie',
        data: { labels: Object.keys(src), datasets: [{ data: Object.values(src), backgroundColor: ['#4285F4','#EA4335','#FBBC05','#34A853','#8E44AD'] }] },
        ...pieConfig
    });

    if(occChart) occChart.destroy();
    occChart = new Chart(document.getElementById('occupancyPie'), {
        type: 'doughnut',
        data: { labels: ['Đã lấp', 'Trống'], datasets: [{ data: [rate, 100-rate], backgroundColor: ['#34A853','#eee'] }] },
        ...pieConfig
    });
}

// 5. HELPER FUNCTIONS
function filterToday() { document.getElementById('filterSpecificDate').value = new Date().toISOString().split('T')[0]; updateUI(); }
function resetFilter() { document.getElementById('filterSpecificDate').value = ''; updateUI(); }
function openTab(id) {
    document.querySelectorAll('.tab-content, .tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    event.currentTarget.classList.add('active');
    if(id === 'report-tab') updateUI();
}
function logout() { sessionStorage.clear(); location.reload(); }
function delB(i) { if(confirm("Xoá?")) { bookings.splice(i,1); localStorage.setItem('homestayData', JSON.stringify(bookings)); updateUI(); } }
function editB(i) {
    const b = bookings[i];
    document.getElementById('guestName').value = b.name;
    document.getElementById('guestPhone').value = b.phone;
    document.getElementById('guestSource').value = b.source;
    document.getElementById('roomNumber').value = b.room;
    document.getElementById('checkIn').value = b.in;
    document.getElementById('checkOut').value = b.out;
    document.getElementById('manualPrice').value = b.manual;
    document.getElementById('editIndex').value = i;
    document.getElementById('submitBtn').innerText = "CẬP NHẬT";
    openTab('input-tab');
}
function showApp() { document.getElementById('auth-overlay').style.display='none'; document.getElementById('main-content').style.display='block'; updateUI(); }
window.onload = () => { if(sessionStorage.getItem('isLoggedIn')) showApp(); };