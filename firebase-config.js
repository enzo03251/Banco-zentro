// ========================================
// FIREBASE CONFIGURATION & INITIALIZATION
// ========================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc, collection, addDoc, query, where, getDocs, deleteDoc } from "https://www.gstatic.com/firebasejs/12.10.0/firebase-firestore.js";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyAWROtucRkIurOSxWDdJP3h2DcvTVlSpEE",
  authDomain: "banco-zentro.firebaseapp.com",
  projectId: "banco-zentro",
  storageBucket: "banco-zentro.firebasestorage.app",
  messagingSenderId: "628846181215",
  appId: "1:628846181215:web:768b3c632ce8f532a594ea"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ========================================
// EXPORTED FUNCTIONS
// ========================================

/**
 * Cria nova conta de usuário
 */
export async function cadastrarUsuario(email, senha, nome) {
  try {
    // Criar usuário no Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(auth, email, senha);
    const uid = userCredential.user.uid;

    // Criar documento do usuário no Firestore
    const userDoc = {
      nome: nome,
      email: email,
      uid: uid,
      dataCriacao: new Date().toISOString()
    };

    await setDoc(doc(db, "usuarios", uid), userDoc);

    // Criar conta bancária inicial
    const contaDoc = {
      saldo: 0,
      limite: 500,
      operacoes: [],
      dataCriacao: new Date().toISOString()
    };

    await setDoc(doc(db, "contas", uid), contaDoc);

    return { sucesso: true, uid, usuario: userDoc };
  } catch (erro) {
    console.error("Erro ao cadastrar:", erro);
    throw erro;
  }
}

/**
 * Faz login do usuário
 */
export async function fazerLogin(email, senha) {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, senha);
    const uid = userCredential.user.uid;

    // Buscar dados do usuário
    const userDoc = await getDoc(doc(db, "usuarios", uid));
    
    if (!userDoc.exists()) {
      throw new Error("Dados do usuário não encontrados");
    }

    return { sucesso: true, uid, usuario: userDoc.data() };
  } catch (erro) {
    console.error("Erro ao fazer login:", erro);
    throw erro;
  }
}

/**
 * Faz logout do usuário
 */
export async function fazerLogout() {
  try {
    await signOut(auth);
    return { sucesso: true };
  } catch (erro) {
    console.error("Erro ao fazer logout:", erro);
    throw erro;
  }
}

/**
 * Obtém o usuário atual autenticado
 */
export function usuarioAtual() {
  return auth.currentUser;
}

/**
 * Monitora mudanças de autenticação
 */
export function monitorarAuthenticacao(callback) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Obtém dados da conta bancária
 */
export async function obterConta(uid) {
  try {
    const contaDoc = await getDoc(doc(db, "contas", uid));
    
    if (!contaDoc.exists()) {
      throw new Error("Conta não encontrada");
    }

    return contaDoc.data();
  } catch (erro) {
    console.error("Erro ao obter conta:", erro);
    throw erro;
  }
}

/**
 * Atualiza dados da conta
 */
export async function atualizarConta(uid, dados) {
  try {
    await updateDoc(doc(db, "contas", uid), dados);
    return { sucesso: true };
  } catch (erro) {
    console.error("Erro ao atualizar conta:", erro);
    throw erro;
  }
}

/**
 * Registra uma transação
 */
export async function registrarTransacao(uid, tipo, valor, descricao, destId = null) {
  try {
    const transacao = {
      tipo: tipo, // 'deposito', 'saque', 'transferencia'
      valor: parseFloat(valor),
      descricao: descricao,
      destId: destId,
      data: new Date().toISOString()
    };

    // Adicionar à coleção de transações
    const transacaoRef = await addDoc(collection(db, `contas/${uid}/transacoes`), transacao);

    return { sucesso: true, id: transacaoRef.id };
  } catch (erro) {
    console.error("Erro ao registrar transação:", erro);
    throw erro;
  }
}

/**
 * Obtém todas as transações de uma conta
 */
export async function obterTransacoes(uid) {
  try {
    const transacoesRef = collection(db, `contas/${uid}/transacoes`);
    const q = query(transacoesRef);
    const querySnapshot = await getDocs(q);

    const transacoes = [];
    querySnapshot.forEach((doc) => {
      transacoes.push({
        id: doc.id,
        ...doc.data()
      });
    });

    // Ordena por data decrescente
    transacoes.sort((a, b) => new Date(b.data) - new Date(a.data));

    return transacoes;
  } catch (erro) {
    console.error("Erro ao obter transações:", erro);
    throw erro;
  }
}

/**
 * Obtém usuário por email (para transferências)
 */
export async function obterUsuarioPorEmail(email) {
  try {
    const usuariosRef = collection(db, "usuarios");
    const q = query(usuariosRef, where("email", "==", email));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      throw new Error("Usuário não encontrado");
    }

    const usuario = querySnapshot.docs[0].data();
    return usuario;
  } catch (erro) {
    console.error("Erro ao buscar usuário:", erro);
    throw erro;
  }
}

/**
 * Obtém dados do usuário pelo UID
 */
export async function obterUsuario(uid) {
  try {
    const usuarioDoc = await getDoc(doc(db, "usuarios", uid));
    
    if (!usuarioDoc.exists()) {
      // Se o documento não existe, criar um com dados do Auth
      const usuario = auth.currentUser;
      if (usuario) {
        const novoUsuario = {
          nome: usuario.email.split('@')[0],
          email: usuario.email,
          uid: uid,
          dataCriacao: new Date().toISOString()
        };
        
        await setDoc(doc(db, "usuarios", uid), novoUsuario);
        
        // Também criar conta bancária se não existir
        try {
          const contaDoc = await getDoc(doc(db, "contas", uid));
          if (!contaDoc.exists()) {
            await setDoc(doc(db, "contas", uid), {
              saldo: 0,
              limite: 500,
              operacoes: [],
              dataCriacao: new Date().toISOString()
            });
          }
        } catch (e) {
          console.warn("Erro ao criar conta:", e);
        }
        
        return novoUsuario;
      }
      
      throw new Error("Usuário não encontrado");
    }

    return usuarioDoc.data();
  } catch (erro) {
    console.error("Erro ao obter usuário:", erro);
    throw erro;
  }
}

/**
 * Deleta uma transação específica
 */
export async function deletarTransacao(uid, transacaoId) {
  try {
    await deleteDoc(doc(db, `contas/${uid}/transacoes/${transacaoId}`));
    return { sucesso: true };
  } catch (erro) {
    console.error("Erro ao deletar transação:", erro);
    throw erro;
  }
}

/**
 * Deleta todas as transações de uma conta
 */
export async function deletarTodasTransacoes(uid) {
  try {
    const transacoesRef = collection(db, `contas/${uid}/transacoes`);
    const querySnapshot = await getDocs(transacoesRef);
    
    const deletePromises = [];
    querySnapshot.forEach((d) => {
      deletePromises.push(deleteDoc(d.ref));
    });
    
    await Promise.all(deletePromises);
    return { sucesso: true };
  } catch (erro) {
    console.error("Erro ao deletar transações:", erro);
    throw erro;
  }
}
