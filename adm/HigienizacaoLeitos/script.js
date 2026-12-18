const registros = [];

const elementos = {
    statusGestao: document.getElementById("statusGestao"),
    statusChecklist: document.getElementById("statusChecklist"),
    busca: document.getElementById("busca"),
    filtroOrigem: document.getElementById("filtroOrigem"),
    dataInicial: document.getElementById("dataInicial"),
    dataFinal: document.getElementById("dataFinal"),
    limparFiltros: document.getElementById("limparFiltros"),
    totalRegistros: document.getElementById("totalRegistros"),
    listaRegistros: document.getElementById("listaRegistros"),
    modal: document.getElementById("modalDetalhes"),
    conteudoDetalhes: document.getElementById("conteudoDetalhes"),
    fecharModal: document.getElementById("fecharModal"),
    atualizarDados: document.getElementById("atualizarDados"),
    abrirConfiguracoes: document.getElementById("abrirConfiguracoes"),
    painelImportacao: document.getElementById("painelImportacao"),
    telaCarregamento: document.getElementById("telaCarregamento"),
    ultimaAtualizacao: document.getElementById("ultimaAtualizacao"),
    kpiTotal: document.getElementById("kpiTotal"),
    kpiGestao: document.getElementById("kpiGestao"),
    kpiGestaoSub: document.getElementById("kpiGestaoSub"),
    kpiTerminal: document.getElementById("kpiTerminal"),
    kpiMedia: document.getElementById("kpiMedia")
};

const ROTULOS_ORIGEM = {
    "Higienização de Leitos": {
        nome: "Alta, óbito ou transferência",
        classe: "tag-origem-higienizacao"
    },
    "Checklist Fácil": {
        nome: "Terminal de longa permanência",
        classe: "tag-origem-checklist"
    }
};

// Faixas do percentual do Checklist Fácil (ajuste aqui se a meta for outra)
const META_CONFORME = 90;
const META_ATENCAO = 70;

// ======================================================
// PAINEL DE CONFIGURAÇÕES (carregar bases de dados)
// ======================================================

function definirPainelImportacao(aberto) {
    elementos.painelImportacao.hidden = !aberto;
    elementos.abrirConfiguracoes.setAttribute("aria-expanded", String(aberto));
}

// ======================================================
// FUNÇÕES GERAIS
// ======================================================

function texto(valor) {
    if (valor === null || valor === undefined) return "";
    return String(valor).trim();
}

function escaparHTML(valor) {
    return texto(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function localizarColuna(cabecalhos, nome) {
    return cabecalhos.findIndex(
        coluna => texto(coluna).toLowerCase() === nome.toLowerCase()
    );
}

function valorColuna(linha, cabecalhos, nome) {
    const indice = localizarColuna(cabecalhos, nome);

    if (indice === -1) return "";

    return texto(linha[indice]);
}

// Converte datas para um objeto Date.
// Aceita dd/mm/aaaa, dd/mm/aaaa hh:mm:ss e aaaa-mm-dd.
function interpretarData(valor) {
    if (!valor) return null;

    if (valor instanceof Date && !isNaN(valor)) {
        return valor;
    }

    const valorTexto = texto(valor);

    let resultado = valorTexto.match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
    );

    if (resultado) {
        return new Date(
            Number(resultado[3]),
            Number(resultado[2]) - 1,
            Number(resultado[1]),
            Number(resultado[4] || 0),
            Number(resultado[5] || 0),
            Number(resultado[6] || 0)
        );
    }

    resultado = valorTexto.match(
        /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/
    );

    if (resultado) {
        return new Date(
            Number(resultado[1]),
            Number(resultado[2]) - 1,
            Number(resultado[3]),
            Number(resultado[4] || 0),
            Number(resultado[5] || 0),
            Number(resultado[6] || 0)
        );
    }

    return null;
}

function formatarData(data) {
    if (!data || isNaN(data)) return "";

    return data.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function dataParaFiltro(data) {
    if (!data || isNaN(data)) return "";

    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function combinarDataHora(data, hora) {
    const dataTexto = texto(data);
    const horaTexto = texto(hora);

    if (!dataTexto) return null;

    return interpretarData(
        horaTexto ? `${dataTexto} ${horaTexto}` : dataTexto
    );
}

function criarItem(nome, resultado) {
    return {
        nome: texto(nome) || "Item sem identificação",
        resultado: texto(resultado) || "Sem resposta"
    };
}

// ======================================================
// LEITURA DA BASE: GESTÃO DE LEITOS
// ======================================================

function lerGestaoLeitos(matriz) {
    const indiceCabecalho = matriz.findIndex(linha =>
        linha.some(coluna => texto(coluna) === "CD_CHECKLIST")
    );

    if (indiceCabecalho === -1) {
        const lidas = (matriz[0] || []).map(texto).filter(Boolean).slice(0, 6).join(" | ");

        throw new Error(
            "não encontrei a coluna \"CD_CHECKLIST\" nesta aba. " +
            "Confira o gid. Primeiras colunas lidas: " + (lidas || "(aba vazia)")
        );
    }

    const cabecalhos = matriz[indiceCabecalho];
    const linhas = matriz.slice(indiceCabecalho + 1);

    const indice = nome => localizarColuna(cabecalhos, nome);

    const novosRegistros = [];

    linhas.forEach(linha => {
        const codigo = texto(linha[indice("CD_CHECKLIST")]);

        if (!codigo) return;

        const itens = cabecalhos
            .slice(7, 28)
            .map((nome, posicao) => {
                const resultado = texto(linha[7 + posicao]);

                const resultadoExibido =
    resultado.toUpperCase() === "S" ? "Conforme" :
    resultado.toUpperCase() === "N" ? "Não conforme" :
    resultado;

return criarItem(nome, resultadoExibido);
            });

        const quarto = itens.slice(0, 12);
        const banheiro = itens.slice(12, 21);

        const data = interpretarData(
            linha[indice("DT_CHECKLIST")]
        );

        const possuiNaoConformidade = itens.some(
    item => item.resultado === "Não conforme"
);

        const resultadoGeral = possuiNaoConformidade
            ? "Com não conformidades"
            : "Conforme";

        novosRegistros.push({
            origem: "Higienização de Leitos",
            codigo,
            data,
            unidade: texto(linha[indice("DS_UNID_INT")]),
            leito: texto(linha[indice("LEITO")]),
            resultado: resultadoGeral,

            identificacao: [
                
                ["Unidade", texto(linha[indice("DS_UNID_INT")])],
                ["Leito", texto(linha[indice("LEITO")])],
                ["Data do checklist", formatarData(data)],
                ["ID checklist", codigo],
                
                
            ],

            secoes: [
                {
                    nome: "Quarto",
                    itens: quarto
                },
                {
                    nome: "Banheiro",
                    itens: banheiro
                }
            ],

            pesquisa: [
                ...linha.map(texto),
                "Alta Óbito Transferência"
            ].join(" ").toLowerCase()
        });
    });

    return novosRegistros;
}

// ======================================================
// LEITURA DA BASE: CHECKLIST FÁCIL
// ======================================================

function lerChecklistFacil(matriz) {
    // A primeira linha contém os grupos.
    // A segunda linha contém os nomes das colunas.
    const igual = (coluna, nome) =>
        texto(coluna).toLowerCase() === nome.toLowerCase();

    const indiceCabecalho = matriz.findIndex(linha =>
        linha.some(coluna => igual(coluna, "Status")) &&
        linha.some(coluna => igual(coluna, "Checklist"))
    );

    if (indiceCabecalho === -1) {
        const lidas = (matriz[0] || []).map(texto).filter(Boolean).slice(0, 6).join(" | ");

        throw new Error(
            "não encontrei as colunas \"Status\" e \"Checklist\" nesta aba. " +
            "Confira o gid. Primeiras colunas lidas: " + (lidas || "(aba vazia)")
        );
    }

    const cabecalhos = matriz[indiceCabecalho];
    const linhas = matriz.slice(indiceCabecalho + 1);

    const novosRegistros = [];

    linhas.forEach(linha => {
        const codigo = valorColuna(linha, cabecalhos, "Código");

        if (!codigo) return;

        // Identificação: posições 21 a 24
        const identificacao = [
            ["Leito", texto(linha[17])],
            ["Responsável", texto(linha[18])],
            ["Higienista", texto(linha[19])]
        ];

        // Inspeção: posições 21 a 30
        const itensInspecao = cabecalhos
            .slice(21, 31)
            .map((nome, posicao) =>
                criarItem(nome, linha[21 + posicao])
            );

        // Banheiro: posições 32 a 40
        const itensBanheiro = cabecalhos
            .slice(32, 41)
            .map((nome, posicao) =>
                criarItem(nome, linha[32 + posicao])
            );

        const data = combinarDataHora(
            valorColuna(linha, cabecalhos, "Data de conclusão"),
            valorColuna(linha, cabecalhos, "Hora de conclusão")
        );

        const unidade = valorColuna(linha, cabecalhos, "Unidade");

        const leito = valorColuna(linha, cabecalhos, "Leito");

        const resultado = valorColuna(linha, cabecalhos, "Resultado");

        novosRegistros.push({
            origem: "Checklist Fácil",
            codigo,
            data,
            unidade,
            leito,
            resultado: resultado ? `${resultado}%` : "",

            identificacao: [

                ["Inspetor", texto(linha[18])],
                ["Higienista", texto(linha[19])],
                ["Checklist", valorColuna(linha, cabecalhos, "Checklist")],
                ["Quarto", valorColuna(linha, cabecalhos, "Unidade")],
                ["Setor", valorColuna(linha, cabecalhos, "Tipo de Unidade")],
                ["Data de conclusão", formatarData(data)],
                ["Resultado geral", resultado ? `${resultado}%` : ""],

            ],

            secoes: [
                {
                    nome: "Identificação",
                    itens: identificacao.map(([nome, valor]) =>
                        criarItem(nome, valor)
                    )
                },
                {
                    nome: "Quarto",
                    itens: itensInspecao
                },
                {
                    nome: "Banheiro",
                    itens: itensBanheiro
                }
            ],

            pesquisa: [
                ...linha.map(texto),
                unidade,
                leito,
                codigo
            ].join(" ").toLowerCase()
        });
    });

    return novosRegistros;
}

// ======================================================
// CARREGAMENTO DO GOOGLE SHEETS (exportação em CSV)
// ======================================================
//
// CONFIGURAÇÃO — preencha apenas esta parte:
//
// 1) PLANILHA_ID: é o trecho da URL da planilha entre "/d/" e "/edit".
//    https://docs.google.com/spreadsheets/d/  >>> ESTE_TRECHO <<<  /edit#gid=0
//
// 2) gid de cada aba: aparece na URL ao clicar na aba ("...#gid=123456").
//
// 3) A planilha precisa estar compartilhada como
//    "Qualquer pessoa com o link: Leitor".
//
// 4) (Opcional) Se o navegador bloquear a leitura (erro de CORS), use
//    Arquivo > Compartilhar > Publicar na Web, escolha a aba, formato CSV,
//    e cole o link gerado no campo "url" da aba correspondente.

const PLANILHA_ID = "1CQRmeZCtdYv-j3vSwwAaIDs8ZPIBPV0Jvt9uIwSmxFY";

const ABAS = {
    gestao: {
        origem: "Higienização de Leitos",
        gid: "0",                 // gid da aba de Gestão de Leitos
        url: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTYrN8af4dLdwT2Vqk_YdNhg6PXX0bcABi88EpNlt6PSO9JRZNqT8vdMHD64eagrUIqJX5BDy67SUKo/pub?gid=0&single=true&output=csv",                  // opcional: link "Publicar na Web" (CSV)
        status: elementos.statusGestao,
        leitor: lerGestaoLeitos
    },
    checklist: {
        origem: "Checklist Fácil",
        gid: "1394498821",                 // gid da aba do Checklist Fácil
        url: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTYrN8af4dLdwT2Vqk_YdNhg6PXX0bcABi88EpNlt6PSO9JRZNqT8vdMHD64eagrUIqJX5BDy67SUKo/pub?gid=1394498821&single=true&output=csv",                  // opcional: link "Publicar na Web" (CSV)
        status: elementos.statusChecklist,
        leitor: lerChecklistFacil
    }
};

function urlDaAba(aba) {
    if (aba.url) return aba.url;

    return `https://docs.google.com/spreadsheets/d/${PLANILHA_ID}` +
        `/export?format=csv&gid=${encodeURIComponent(aba.gid)}`;
}

// Converte o texto CSV na mesma "matriz" (linhas x colunas) que antes vinha
// do Excel, assim os leitores lerGestaoLeitos/lerChecklistFacil não mudam.
// raw:true mantém tudo como texto, sem converter datas ou números.
function csvParaMatriz(csv) {
    const workbook = XLSX.read(csv, { type: "string", raw: true });
    const planilha = workbook.Sheets[workbook.SheetNames[0]];

    return XLSX.utils.sheet_to_json(planilha, {
        header: 1,
        defval: "",
        raw: true
    });
}

async function carregarAba(aba) {
    aba.status.textContent = "Carregando...";

    try {
        const resposta = await fetch(urlDaAba(aba), { cache: "no-store" });

        if (!resposta.ok) {
            throw new Error(`o Google respondeu com erro ${resposta.status}`);
        }

        const conteudo = await resposta.text();

        // Planilha privada: o Google devolve uma página HTML de login
        if (/^\s*<(!doctype|html)/i.test(conteudo)) {
            throw new Error("a planilha não está compartilhada por link");
        }

        const novosRegistros = aba.leitor(csvParaMatriz(conteudo));

        substituirRegistros(aba.origem, novosRegistros);

        const hora = new Date().toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit"
        });

        aba.status.textContent =
            `${novosRegistros.length} registros — atualizado às ${hora}`;

        return true;

    } catch (erro) {
        console.error(`Erro ao carregar "${aba.origem}":`, erro);

        aba.status.textContent = erro instanceof TypeError
            ? "Erro: não foi possível acessar a planilha (rede ou CORS — veja as instruções no script.js)"
            : `Erro: ${erro.message}`;

        return false;
    }
}

const TEMPO_MINIMO_LOADING = 700; // ms, evita que a tela "pisque"

function mostrarCarregamento(visivel) {
    elementos.telaCarregamento.classList.toggle("oculto", !visivel);
    elementos.telaCarregamento.setAttribute("aria-hidden", String(!visivel));
}

async function atualizarDados() {
    const inicio = Date.now();

    elementos.atualizarDados.disabled = true;
    mostrarCarregamento(true);

    const resultados = await Promise.all(
        Object.values(ABAS).map(carregarAba)
    );

    const restante = TEMPO_MINIMO_LOADING - (Date.now() - inicio);
    if (restante > 0) {
        await new Promise(resolver => setTimeout(resolver, restante));
    }

    elementos.atualizarDados.disabled = false;

    if (resultados.includes(true)) {
        elementos.ultimaAtualizacao.textContent =
            "Atualizado às " + new Date().toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit"
            });
    }

    mostrarCarregamento(false);

    renderizarRegistros();

    // Se alguma aba falhou, abre o painel para o usuário ver o motivo
    if (resultados.includes(false)) {
        definirPainelImportacao(true);
    }
}


function substituirRegistros(origem, novosRegistros) {
    const outrosRegistros = registros.filter(
        registro => registro.origem !== origem
    );

    registros.length = 0;

    registros.push(
        ...outrosRegistros,
        ...novosRegistros
    );
}


// ======================================================
// SELOS DE RESULTADO E INDICADORES
// ======================================================

function percentual(valor) {
    const numero = parseFloat(texto(valor).replace("%", "").replace(",", "."));
    return isNaN(numero) ? null : numero;
}

function classeBadge(valor) {
    const v = texto(valor).toLowerCase();
    const pct = /^\d+([.,]\d+)?\s*%$/.test(v) ? percentual(v) : null;

    if (pct !== null) {
        if (pct >= META_CONFORME) return "badge-ok";
        if (pct >= META_ATENCAO) return "badge-alerta";
        return "badge-erro";
    }

    if (!v || v === "sem resposta" || /aplica/.test(v)) return "badge-neutro";
    if (/n[aã]o conforme|reprov|^n[aã]o$/.test(v)) return "badge-erro";
    if (/^(conforme|sim|ok|aprovado)$/.test(v)) return "badge-ok";

    return "badge-neutro";
}

function atualizarIndicadores(lista) {
    const gestao = lista.filter(r => r.origem === "Higienização de Leitos");
    const terminal = lista.filter(r => r.origem === "Checklist Fácil");

    const comPendencia = gestao.filter(
        r => classeBadge(r.resultado) === "badge-erro"
    ).length;

    const percentuais = terminal
        .map(r => percentual(r.resultado))
        .filter(n => n !== null);

    elementos.kpiTotal.textContent = lista.length;
    elementos.kpiGestao.textContent = gestao.length;
    elementos.kpiGestaoSub.textContent = comPendencia
        ? `Altas, óbitos e transferências (${comPendencia} com não conformidade)`
        : "Altas, óbitos e transferências";
    elementos.kpiTerminal.textContent = terminal.length;
    elementos.kpiMedia.textContent = percentuais.length
        ? `${(percentuais.reduce((a, b) => a + b, 0) / percentuais.length)
            .toFixed(1).replace(".", ",")}%`
        : "–";
}

// ======================================================
// FILTROS E LISTAGEM
// ======================================================

function obterRegistrosFiltrados() {
    const busca = texto(elementos.busca.value).toLowerCase();
    const origem = elementos.filtroOrigem.value;
    const dataInicial = elementos.dataInicial.value;
    const dataFinal = elementos.dataFinal.value;

    return registros
        .filter(registro => {
            if (origem && registro.origem !== origem) {
                return false;
            }

            if (busca && !registro.pesquisa.includes(busca)) {
                return false;
            }

            if (dataInicial) {
                const dataRegistro = dataParaFiltro(registro.data);

                if (!dataRegistro || dataRegistro < dataInicial) {
                    return false;
                }
            }

            if (dataFinal) {
                const dataRegistro = dataParaFiltro(registro.data);

                if (!dataRegistro || dataRegistro > dataFinal) {
                    return false;
                }
            }

            return true;
        })
        .sort((a, b) => {
            const dataA = a.data ? a.data.getTime() : 0;
            const dataB = b.data ? b.data.getTime() : 0;

            return dataB - dataA;
        });
}

function renderizarRegistros() {
    const filtrados = obterRegistrosFiltrados();

    elementos.totalRegistros.textContent =
        `${filtrados.length} registros encontrados`;

    atualizarIndicadores(filtrados);

    if (filtrados.length === 0) {
        elementos.listaRegistros.innerHTML = `
            <tr>
                <td colspan="7" class="vazio">
                    Nenhum registro encontrado.
                </td>
            </tr>
        `;

        return;
    }

    elementos.listaRegistros.innerHTML = filtrados.map((registro, indice) => `
        <tr>
            <td>${escaparHTML(formatarData(registro.data))}</td>
            <td>
                <span class="tag-origem ${(ROTULOS_ORIGEM[registro.origem] || {}).classe || ""}">
                    ${escaparHTML((ROTULOS_ORIGEM[registro.origem] || {}).nome || registro.origem)}
                </span>
            </td>
            <td>${escaparHTML(registro.unidade)}</td>
            <td>${escaparHTML(registro.leito)}</td>
            <td>${escaparHTML(registro.codigo)}</td>
            <td>
                <span class="badge ${classeBadge(registro.resultado)}">
                    ${escaparHTML(registro.resultado || "Sem resultado")}
                </span>
            </td>
            <td>
                <button
                    class="abrir-detalhes"
                    type="button"
                    data-indice="${indice}"
                >
                    Abrir
                </button>
            </td>
        </tr>
    `).join("");

    elementos.listaRegistros.querySelectorAll(".abrir-detalhes")
        .forEach(botao => {
            botao.addEventListener("click", () => {
                const indice = Number(botao.dataset.indice);
                abrirDetalhes(filtrados[indice]);
            });
        });
}

// ======================================================
// DETALHES DO CHECKLIST
// ======================================================

function abrirDetalhes(registro) {
    const identificacao = registro.identificacao.map(([nome, valor]) => `
        <div class="dado">
            <strong>${escaparHTML(nome)}</strong>
            ${escaparHTML(valor || "-")}
        </div>
    `).join("");

    const secoes = registro.secoes.map(secao => `
        <div class="grupo-itens">
            <h3>${escaparHTML(secao.nome)}</h3>

            ${secao.itens.map(item => `
                <div class="item-checklist">
                    <span>${escaparHTML(item.nome)}</span>
                    <span class="resultado-item">
                        <span class="badge ${classeBadge(item.resultado)}">
                            ${escaparHTML(item.resultado)}
                        </span>
                    </span>
                </div>
            `).join("")}
        </div>
    `).join("");

    elementos.conteudoDetalhes.innerHTML = `
        <div class="dados-registro">
            <div class="dado">
                <strong>Origem</strong>
                ${escaparHTML(registro.origem)}
            </div>

            ${identificacao}
        </div>

        ${secoes}
    `;

    elementos.modal.showModal();
}

// ======================================================
// EVENTOS
// ======================================================

elementos.atualizarDados.addEventListener("click", atualizarDados);

elementos.abrirConfiguracoes.addEventListener("click", () => {
    definirPainelImportacao(elementos.painelImportacao.hidden);
});

elementos.busca.addEventListener("input", renderizarRegistros);

elementos.filtroOrigem.addEventListener("change", renderizarRegistros);

elementos.dataInicial.addEventListener("change", renderizarRegistros);

elementos.dataFinal.addEventListener("change", renderizarRegistros);

elementos.limparFiltros.addEventListener("click", () => {
    elementos.busca.value = "";
    elementos.filtroOrigem.value = "";
    elementos.dataInicial.value = "";
    elementos.dataFinal.value = "";

    renderizarRegistros();
});

elementos.fecharModal.addEventListener("click", () => {
    elementos.modal.close();
});

elementos.modal.addEventListener("click", evento => {
    if (evento.target === elementos.modal) {
        elementos.modal.close();
    }
});

// ======================================================
// INICIALIZAÇÃO
// ======================================================

renderizarRegistros();
atualizarDados();