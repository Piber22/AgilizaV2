console.log("✅ Dimensionamento.js carregado!");

// Dados da última mensagem gerada
let dadosRecebidos = null;

// id do input -> nome do setor (usado na mensagem e no registro do banco)
const SETORES = [
  { id: "v5PL",     nome: "5º Andar - Prolongados" },
  { id: "v5GR",     nome: "5º Andar - Giro rápido" },
  { id: "v5UTI",    nome: "5º Andar - UTI" },
  { id: "v4A",      nome: "4º Andar - Lado A" },
  { id: "v4B",      nome: "4º Andar - Lado B" },
  { id: "v3A",      nome: "3º Andar" },
  { id: "v2bloco",  nome: "2º Andar/Bloco" },
  { id: "usr",      nome: "Saúde Mental - Feminina" },
  { id: "usm",      nome: "Saúde Mental - Masculina" },
  { id: "terreos",  nome: "Térreos - Internação e ADM" },
  { id: "rouparia", nome: "Rouparia" },
  { id: "residuos", nome: "Resíduos / Área suja" }
];

// ---------- Supabase: carregar nomes ----------
// Equipes que não devem aparecer no sistema (comparação sem diferenciar maiúsculas/acentos)
const EQUIPES_IGNORADAS = ["afastados"];

const normalizar = t => (t || "").trim().toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Lista de colaboradores ativos (nome + equipe), já sem as equipes ignoradas
let colaboradores = [];

async function carregarNomes() {
  try {
    const { data, error } = await sb
      .from("colaboradores")
      .select("nome, equipe")
      .eq("ativo", true)
      .order("nome");

    if (error) throw error;
    colaboradores = (data || []).filter(
      c => !EQUIPES_IGNORADAS.map(normalizar).includes(normalizar(c.equipe))
    );

    if (colaboradores.length === 0) {
      console.warn("⚠️ Nenhum colaborador ativo encontrado.");
      return;
    }

    // Select "Responsável": valores distintos da coluna "equipe"
    const equipes = [...new Set(
      colaboradores.map(c => (c.equipe || "").trim()).filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, "pt-BR"));

    const select = document.getElementById("responsavel");
    select.innerHTML = '<option value="" disabled selected>Selecione o nome</option>';
    equipes.forEach(eq => {
      const opt = document.createElement("option");
      opt.value = eq;
      opt.textContent = eq;
      select.appendChild(opt);
    });

    console.log(`✅ ${colaboradores.length} colaboradores e ${equipes.length} equipes carregados`);
  } catch (erro) {
    console.error("❌ Erro ao carregar nomes do Supabase:", erro);
  }
}

// Mostra nos campos de setor apenas os nomes da equipe selecionada
function atualizarSugestoes(equipe) {
  const datalist = document.getElementById("listaColaboradores");
  datalist.innerHTML = "";

  colaboradores
    .filter(c => (c.equipe || "").trim() === equipe)
    .forEach(c => {
      const opt = document.createElement("option");
      opt.value = c.nome;
      datalist.appendChild(opt);
    });
}

// ---------- Supabase: salvar registros ----------
async function salvarDimensionamento(dados) {
  try {
    const linhas = SETORES
      .filter(s => dados.setores[s.id])
      .map(s => ({
        data: dados.dataISO,
        responsavel: dados.responsavel || null,
        setor: s.nome,
        colaborador: dados.setores[s.id]
      }));

    if (linhas.length === 0) {
      console.warn("⚠️ Nenhum setor preenchido para salvar.");
      return true;
    }

    const { error } = await sb
      .from("dimensionamento_registros")
      .upsert(linhas, { onConflict: "data,setor" });

    if (error) throw error;

    console.log(`✅ ${linhas.length} registros salvos no Supabase`);
    return true;
  } catch (erro) {
    console.error("❌ Erro ao salvar no Supabase:", erro);
    return false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  carregarNomes();

  document.getElementById("responsavel").addEventListener("change", function () {
    atualizarSugestoes(this.value);
  });

  // ---------- Gerar mensagem ----------
  document.getElementById("gerarBtn").addEventListener("click", function () {
    const dataInput = document.getElementById("dataRecebimento").value;
    let dataISO, dataStr;

    if (dataInput) {
      const [a, m, d] = dataInput.split("-");
      dataISO = dataInput;
      dataStr = `${d}/${m}/${a}`;
    } else {
      const hoje = new Date();
      const d = String(hoje.getDate()).padStart(2, "0");
      const m = String(hoje.getMonth() + 1).padStart(2, "0");
      const a = hoje.getFullYear();
      dataISO = `${a}-${m}-${d}`;
      dataStr = `${d}/${m}/${a}`;
    }

    const responsavel = document.getElementById("responsavel").value || "";

    const setores = {};
    SETORES.forEach(s => {
      setores[s.id] = document.getElementById(s.id).value.trim();
    });

    dadosRecebidos = { dataISO, data: dataStr, responsavel, setores };

    const v = setores;
    let msg = `📋 DIMENSIONAMENTO 📋\n📌 Responsável: ${responsavel.toUpperCase()}\n🗓️ Data: ${dataStr}\n\n`;
    msg += `5º Andar - Prolongados: ${v.v5PL}\n`;
    msg += `5º Andar - Giro rápido: ${v.v5GR}\n`;
    msg += `5º Andar - UTI: ${v.v5UTI}\n\n`;
    msg += `4º Andar - Lado A: ${v.v4A}\n`;
    msg += `4º Andar - Lado B: ${v.v4B}\n\n`;
    msg += `3º Andar: ${v.v3A}\n\n`;
    msg += `2º Andar/Bloco: ${v.v2bloco}\n\n`;
    msg += `Saúde Mental - Feminina: ${v.usr}\n`;
    msg += `Saúde Mental - Masculina: ${v.usm}\n\n`;
    msg += `Térreos - Internação e ADM: ${v.terreos}\n`;
    msg += `Rouparia: ${v.rouparia}\n\n`;
    msg += `Resíduos / Área suja: ${v.residuos}\n`;

    document.getElementById("resultado").value = msg;
    console.log("✅ Mensagem gerada:", dadosRecebidos);
  });

  // ---------- Copiar, salvar no Supabase e abrir WhatsApp ----------
  document.getElementById("copiarBtn").addEventListener("click", async function () {
    const textarea = document.getElementById("resultado");
    if (textarea.value.trim() === "") {
      alert("Não há mensagem para copiar!");
      return;
    }

    try {
      // 1) Copia (precisa ocorrer logo no clique)
      await navigator.clipboard.writeText(textarea.value);
      console.log("📋 Mensagem copiada para área de transferência");
    } catch (err) {
      console.error("Erro ao copiar: ", err);
      alert("Não foi possível copiar a mensagem.");
      return;
    }

    // 2) Salva no Supabase ANTES de sair da página
    if (dadosRecebidos) {
      const ok = await salvarDimensionamento(dadosRecebidos);
      if (!ok) alert("A mensagem foi copiada, mas houve erro ao salvar no sistema. Verifique o console.");
    } else {
      console.warn("⚠️ Nenhum dado para salvar. Gere a mensagem primeiro!");
    }

    // 3) Abre o grupo do WhatsApp
    const inviteCode = "CCzl3lfFduN2HcT2ge1OBQ";
    window.location.href = `whatsapp://chat?code=${inviteCode}`;
    console.log("📱 Abrindo grupo do WhatsApp");
  });
});
