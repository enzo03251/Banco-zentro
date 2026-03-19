const LIMITE = 500;
// Função utilitária para buscar elementos pelo ID mais fácil
const $ = id => document.getElementById(id);

function getAuth() {
    return JSON.parse(localStorage.getItem('zentro_auth') || 'null');
}

function requireAuth() {
    const auth = getAuth();
    if (!auth) {
        window.location.href = 'login.html';
        return null;
    }
    return auth;
}

function accountKey() {
    const auth = getAuth();
    if (!auth) return 'zentro_conta';
    return `zentro_conta_${auth.uid}`;
}

function getState() {
    const key = accountKey();
    const s = JSON.parse(localStorage.getItem(key) || 'null');
    if (s) return s;
    const auth = getAuth();
    const nome = auth ? auth.nome : 'Usuário';
    const base = { nome, saldo: 0, limite: LIMITE, operacoes: [] };
    localStorage.setItem(key, JSON.stringify(base));
    return base;
}

function save(s) {
    localStorage.setItem(accountKey(), JSON.stringify(s));
    atualizar();
}

function logout() {
    localStorage.removeItem('zentro_auth');
    window.location.href = 'login.html';
}

function fmt(v) {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function atualizar() {
    const auth = requireAuth();
    if (!auth) return;

    const s = getState();
    $('nomeUsuario').innerText = 'Olá, ' + s.nome.split(' ')[0];
    $('saldoAtual').innerText = fmt(s.saldo);
    $('limiteAtual').innerText = fmt(s.limite ?? LIMITE);

    $('listaExtrato').innerHTML = s.operacoes.length ? s.operacoes.map(op => `
        <li class="item-extrato">
            <div><strong>${op.tipo === 'deposito' ? 'Depósito' : op.tipo === 'saque' ? 'Saque' : 'Transferência'}${op.dest ? ' → ' + op.dest : ''}</strong><small>${op.desc || '—'} · ${new Date(op.data).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' })}</small></div>
            <span class="${op.tipo === 'deposito' ? 'pos' : 'neg'}">${op.tipo === 'deposito' ? '+' : '-'} ${fmt(op.valor)}</span>
        </li>`).reverse().join('') : '<li class="vazio">Nenhuma operação ainda.</li>';
}

function transacao(tipo, inputVal, inputDesc, destId = null) {
    const val = parseFloat($(inputVal).value);
    const desc = $(inputDesc).value.trim() || (tipo.charAt(0).toUpperCase() + tipo.slice(1));
    const s = getState();

    if (!val || val <= 0) return toast('Informe um valor válido.', true);

    let dest = '';
    if (destId) {
        dest = $(destId).value.trim();
        if (!dest) return toast('Informe o destino.', true);
    }

    const executar = () => {
        s.saldo += (tipo === 'deposito' ? val : -val);
        s.operacoes.push({ tipo, valor: val, desc: dest ? `${desc} (Para: ${dest})` : desc, dest: dest || null, data: new Date().toISOString() });
        save(s);

        $(inputVal).value = '';
        $(inputDesc).value = '';
        if (destId) $(destId).value = '';

        toast(`${tipo.charAt(0).toUpperCase() + tipo.slice(1)} de ${fmt(val)} realizado!`);
    };

    if (tipo !== 'deposito') {
        if (val > s.saldo + LIMITE) return toast('Valor excede saldo + limite.', true);
        const falta = val - s.saldo;
        if (falta > 0) return abrirModal(falta, executar);
    }

    executar();
}

const depositar = () => transacao('deposito', 'valorDeposito', 'descDeposito');
const sacar = () => transacao('saque', 'valorSaque', 'descSaque');
const transferir = () => transacao('transferencia', 'valorTransf', 'descTransf', 'destTransf');

function toast(msg, erro) {
    const t = $('toast');
    t.innerText = msg;
    t.className = 'toast show' + (erro ? ' erro' : '');
    setTimeout(() => t.className = 'toast', 3000);
}

document.querySelectorAll('.aba').forEach(b => {
    b.onclick = () => {
        document.querySelectorAll('.aba, .painel').forEach(el => el.classList.remove('active'));
        b.classList.add('active');
        $('painel-' + b.dataset.aba).classList.add('active');
    };
});

let acaoPendente = null;

function abrirModal(v, cb) {
    $('modalVal').innerText = fmt(v);
    $('overlay').classList.add('show');
    acaoPendente = cb;
}

function fecharModal() {
    $('overlay').classList.remove('show');
    acaoPendente = null;
}

$('btnConfirmar').onclick = () => {
    fecharModal();
    if (typeof acaoPendente === 'function') acaoPendente();
};

requireAuth();
atualizar();