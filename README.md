# Banco Zentro - Autenticação e Relacionamentos

## Visão geral

Projeto com fluxo de cadastro, login e painel de conta com transações (depósito, saque, transferência, extrato). A persistência atual usa `localStorage`. Futuro passo: conectar com Firebase Auth + Firestore/Realtime Database.

## Arquivos principais

- `teladecadastro.html` - tela inicial de escolha entre entrar e cadastrar.
- `login.html` - tela de login.
- `cadastro.html` - tela de cadastro de usuário.
- `telainicial.html` - painel principal do app (dashboard de conta).
- `telainicial.js` - lógica de transações + autenticação local + estado.

## Fluxo de cadastro e login (localStorage)

1. Cadastro (`cadastro.html`) 
   - Valida campos: nome, e-mail, senha e confirmar senha.
   - Cria `uid` aleatório com `newUid()`.
   - Grava em `localStorage`:
     - `zentro_users`: objeto com chaves por e-mail e valor `{ nome, senha, uid }`.
     - `zentro_conta_<uid>`: conta inicial `{ nome, saldo: 0, limite: 500, operacoes: [] }`.
     - `zentro_auth`: token de sessão `{ email, nome, uid }`.
   - Redireciona para `telainicial.html`.

2. Login (`login.html`)
   - Lê `zentro_users`.
   - Busca usuário por e-mail e compara senha.
   - Se válido, grava `zentro_auth` e vai para `telainicial.html`.

3. Proteção de rota (`telainicial.js`)
   - Função `requireAuth()` redireciona para `login.html` se não autenticado.
   - `accountKey()` usa `uid` para montar chave: `zentro_conta_<uid>`.

4. Dados por usuário em `telainicial.js`
   - `getState()`: carrega conta específica por chave de UID ou inicializa padrão.
   - `save()`: escreve em `zentro_conta_<uid>` e chama `atualizar()`.
   - `logout()`: remove chave `zentro_auth` e redireciona para login.

## Relacionamento de IDs com `auth` (próximo passo com Firebase)

- Cada usuário em Firebase Auth terá `uid` estável.
- Mapeie `uid` para conta em Firestore/Realtime: `contas/{uid}`.
- Tela inicial deve ler `currentUser.uid` e buscar a conta correspondente.
- e.g. Firestore: `db.collection('contas').doc(uid)`.

## Integração com Firebase (esqueleto)

1. Adicionar SDK no `<head>`:
```html
<script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js"></script>
<script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js"></script>
<script src="https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js"></script>
<script>
const firebaseConfig = { /* ... */ };
const app = firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
</script>
```

2. Cadastro autenticado:
   - `createUserWithEmailAndPassword(auth, email, senha)`.
   - `setDoc(doc(db, 'contas', user.uid), { nome, saldo: 0, limite: 500, operacoes: [] });`

3. Login autenticado:
   - `signInWithEmailAndPassword(auth, email, senha)`.
   - `onAuthStateChanged(auth, user => ...)` para proteger rota e redirecionar.

4. Sincronização de transações:
   - `updateDoc(doc(db, 'contas', uid), { saldo: novoSaldo, operacoes: arrayUnion(novaOperacao) })`.

## Observações

- Atualmente o `telainicial.js` armazena `saldo` e `operacoes` em localStorage por usuário (UID). 
- Reforçar validações e criptografia de senha ao migrar para backend real.
- O caminho futuro com Firebase substitui `localStorage` por leituras/gravações Firestore.
