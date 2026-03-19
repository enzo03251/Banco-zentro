import { usuarioAtual, monitorarAuthenticacao, obterConta, obterUsuario, atualizarConta, registrarTransacao, obterTransacoes, deletarTodasTransacoes, fazerLogout } from './firebase-config.js';

const LIMITE = 500;
const $ = id => document.getElementById(id);

let estadoAtual = null;
let uid = null;

// Monitora autenticação
monitorarAuthenticacao(async (usuario) => {
  if (!usuario) {
    window.location.href = 'login.html';
    return;
  }
  uid = usuario.uid;
  await carregarDados();
});

async function carregarDados() {
  if (!uid) return;
  
  try {
    const usuario = await obterUsuario(uid);
    const conta = await obterConta(uid);
    
    estadoAtual = {
      nome: usuario.nome || 'Usuário',
      saldo: conta.saldo || 0,
      limite: conta.limite || LIMITE,
      operacoes: []
    };
    
    // Carregar transações
    const transacoes = await obterTransacoes(uid);
    estadoAtual.operacoes = transacoes.map(t => ({
      tipo: t.tipo,
      valor: t.valor,
      desc: t.descricao,
      dest: t.destId,
      data: t.data
    }));
    
    atualizar();
  } catch (erro) {
    console.error("Erro ao carregar dados:", erro);
    toast('Erro ao carregar dados da conta.', true);
  }
}

function fmt(v) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function atualizar() {
  if (!estadoAtual) return;

  $('nomeUsuario').innerText = 'Olá, ' + estadoAtual.nome.split(' ')[0];
  $('saldoAtual').innerText = fmt(estadoAtual.saldo);
  $('limiteAtual').innerText = fmt(estadoAtual.limite ?? LIMITE);

  $('listaExtrato').innerHTML = estadoAtual.operacoes.length ? estadoAtual.operacoes.map(op => `
    <li class="item-extrato">
      <div><strong>${op.tipo === 'deposito' ? 'Depósito' : op.tipo === 'saque' ? 'Saque' : 'Transferência'}${op.dest ? ' → ' + op.dest : ''}</strong><small>${op.desc || '—'} · ${new Date(op.data).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' })}</small></div>
      <span class="${op.tipo === 'deposito' ? 'pos' : 'neg'}">${op.tipo === 'deposito' ? '+' : '-'} ${fmt(op.valor)}</span>
    </li>`).reverse().join('') : '<li class="vazio">Nenhuma operação ainda.</li>';
}

async function transacao(tipo, inputVal, inputDesc, destId = null) {
  if (!uid || !estadoAtual) return;

  const val = parseFloat($(inputVal).value);
  const desc = $(inputDesc).value.trim() || (tipo.charAt(0).toUpperCase() + tipo.slice(1));

  if (!val || val <= 0) return toast('Informe um valor válido.', true);

  let dest = '';
  if (destId) {
    dest = $(destId).value.trim();
    if (!dest) return toast('Informe o destino.', true);
  }

  const executar = async () => {
    try {
      // Atualizar saldo local
      estadoAtual.saldo += (tipo === 'deposito' ? val : -val);
      
      // Salvar no Firebase
      await atualizarConta(uid, { saldo: estadoAtual.saldo });
      
      // Registrar transação
      await registrarTransacao(uid, tipo, val, desc, dest || null);
      
      // Limpar inputs
      $(inputVal).value = '';
      $(inputDesc).value = '';
      if (destId) $(destId).value = '';

      // Recarregar dados
      await carregarDados();

      toast(`${tipo.charAt(0).toUpperCase() + tipo.slice(1)} de ${fmt(val)} realizado!`);
    } catch (erro) {
      console.error("Erro na transação:", erro);
      toast('Erro ao processar transação.', true);
    }
  };

  if (tipo !== 'deposito') {
    if (val > estadoAtual.saldo + LIMITE) return toast('Valor excede saldo + limite.', true);
    const falta = val - estadoAtual.saldo;
    if (falta > 0) return abrirModal(falta, executar);
  }

  await executar();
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

async function logout() {
  try {
    await fazerLogout();
    window.location.href = 'login.html';
  } catch (erro) {
    console.error("Erro ao fazer logout:", erro);
    toast('Erro ao fazer logout.', true);
  }
}

// Expor funções globalmente para HTML onclick
window.depositar = depositar;
window.sacar = sacar;
window.transferir = transferir;
window.limpar = async () => {
  if (!uid || !estadoAtual) return;
  if (confirm('Limpar histórico de operações?')) {
    try {
      await deletarTodasTransacoes(uid);
      estadoAtual.operacoes = [];
      await carregarDados();
      toast('Histórico limpo.');
    } catch (erro) {
      console.error("Erro ao limpar:", erro);
      toast('Erro ao limpar histórico.', true);
    }
  }
};
window.logout = logout;
window.fecharModal = fecharModal;
