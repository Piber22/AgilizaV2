// =============================
// DADOS — CSV, HISTÓRICO, PENDÊNCIAS
// uniformes-dados.js
// =============================







async function buscarTamanhosHistorico(nomesFuncionarios) {
    await Promise.all(nomesFuncionarios.map(async (nome) => {
        try {
            const { data, error } = await supabaseClient
                .rpc('ultimo_tamanho', { p_funcionario: nome });

            if (error) throw error;

            if (data && data.length > 0) {
                tamanhosHistorico[nome] = {
                    jaleco: data[0].jaleco || '',
                    calca:  data[0].calca  || ''
                };
                return;
            }

            // Sem registro no Supabase → histórico antigo no Sheets (remover depois)
            await buscarTamanhoLegadoSheets(nome);
        } catch (error) {
            console.error(`Erro ao buscar tamanho para ${nome}:`, error);
        }
    }));
}

// TEMPORÁRIO: remover quando o histórico antigo não for mais necessário
async function buscarTamanhoLegadoSheets(nome) {
    const response = await fetch(`${webAppUrl}?funcionario=${encodeURIComponent(nome)}`);
    const data     = await response.json();

    if (data.status !== 'success') return;

    if (data.jaleco || data.calca) {
        tamanhosHistorico[nome] = {
            jaleco: data.jaleco || data.tamanho || '',
            calca:  data.calca  || data.tamanho || ''
        };
    } else if (data.tamanho) {
        tamanhosHistorico[nome] = { jaleco: data.tamanho, calca: data.tamanho };
    }
}

// ── Carregar lista de funcionários via Supabase ──────────────────────────────
async function carregarFuncionarios() {
    try {
        const { data, error } = await supabaseClient
            .from('colaboradores_uniformes')
            .select('nome, validade')
            .order('nome', { ascending: true });

        if (error) throw error;

        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);

        funcionarios = data
            .map(colaborador => {
                const nome = (colaborador.nome || '').trim();
                const validadeRaw = colaborador.validade;

                if (!nome) return null;

                // Sem validade = autorização permanente
                if (!validadeRaw) {
                    return {
                        nome,
                        permanente: true,
                        diasRestantes: null
                    };
                }

                // Supabase retorna DATE no formato YYYY-MM-DD
                const [ano, mes, dia] = validadeRaw
                    .split('-')
                    .map(Number);

                const dataValidade = new Date(ano, mes - 1, dia);
                dataValidade.setHours(0, 0, 0, 0);

                if (isNaN(dataValidade)) {
                    return {
                        nome,
                        permanente: true,
                        diasRestantes: null
                    };
                }

                const diasRestantes = Math.ceil(
                    (dataValidade - hoje) / (1000 * 60 * 60 * 24)
                );

                // Não exibir autorizações vencidas
                if (diasRestantes < 0) return null;

                return {
                    nome,
                    permanente: false,
                    diasRestantes
                };
            })
            .filter(f => f !== null)
            .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));



        renderizarFuncionarios();

    } catch (error) {
        console.error('Erro ao carregar funcionários:', error);

        document.getElementById('funcionariosContainer').innerHTML =
            '<p style="text-align:center; color:#ff4444;">Erro ao carregar funcionários. Verifique a conexão.</p>';
    }
}
