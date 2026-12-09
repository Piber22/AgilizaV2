// =============================
// ENVIO DE DADOS E INICIALIZAÇÃO
// uniformes-envio.js
// =============================

// ── Verificar conectividade real ──────────────────────────────────────────────
// fetch com no-cors NUNCA lança exceção — a resposta opaca é sempre "sucesso"
// mesmo sem internet. O HEAD com cors no webAppUrl é bloqueado pelo CORS do
// Google Apps Script. A solução é pingar um recurso externo pequeno que aceita
// no-cors — se lançar exceção, é NetworkError real (sem internet).
// ── Enviar para o Supabase ───────────────────────────────────────────────────
// Retorna { ok: true } | { ok: false, rede: boolean, error }
// Diferente do Apps Script (no-cors), aqui recebemos erro de verdade,
// então não precisamos mais "pingar" o Google para testar conexão.
async function ev_enviarParaSupabase(registros) {
    if (!navigator.onLine) return { ok: false, rede: true };

    const controller = new AbortController();
    const timeout    = setTimeout(() => controller.abort(), 10000);

    try {
        const { error, status } = await supabaseClient
            .from('registros_uniformes')
            .insert(registros)
            .abortSignal(controller.signal);

        if (!error) return { ok: true };

        // 23505 = id já existe: o envio anterior chegou ao banco, só a resposta se perdeu.
        // O insert é atômico, então o lote inteiro já está salvo → conta como sucesso.
        if (error.code === '23505') return { ok: true };

        // status 0 = a requisição nem chegou ao servidor (sem rede/timeout)
        return { ok: false, rede: status === 0, error };
    } catch (error) {
        return { ok: false, rede: true, error };
    } finally {
        clearTimeout(timeout);
    }
}

// ── Enviar Dados ─────────────────────────────────────────────────────────────
async function enviarDados() {
    mostrarLoading();

    const ocorridoEm = new Date().toISOString();

    const registros = funcionariosSelecionados.map((nome) => {
        let jaleco = '';
        let calca  = '';

        if (tipoOperacao === 'entrega' || abaAtiva === 'ci') {
            // Entrega, ou devolução CI (tamanhos informados no modal)
            const t = tamanhosEscolhidos[nome] || {};
            jaleco  = t.jaleco || '';
            calca   = t.calca  || '';
        } else {
            const t = tamanhosHistorico[nome];
            if (t && typeof t === 'object') {
                jaleco = t.jaleco || '';
                calca  = t.calca  || '';
            } else if (typeof t === 'string') {
                jaleco = t;
                calca  = t;
            }
        }

        return {
            id:          crypto.randomUUID(),
            ocorrido_em: ocorridoEm,
            funcionario: nome,
            tipo:        tipoOperacao,
            origem:      abaAtiva,
            enfermeiro:  abaAtiva === 'ci' ? (dadosCI.enfermeiro || null) : null,
            jaleco:      jaleco || null,
            calca:       calca  || null
            // assinatura: descartada de propósito
        };
    });

    const resultado = await ev_enviarParaSupabase(registros);
    esconderLoading();

    if (resultado.ok) {
        resetarSistema();
        return;
    }

    // Falhou (sem rede ou rejeitado) → guarda na fila para não perder o registro
    console.warn('Envio falhou, salvando na fila offline.', resultado.error);
    try {
        await oq_salvarNaFila(registros);
        await oq_atualizarBadge();
        oq_mostrarToast(
            resultado.rede
                ? '📶 Sem sinal — registro salvo. Será enviado automaticamente.'
                : '⚠️ Erro no envio — registro salvo localmente.',
            'offline'
        );
        resetarSistema();
    } catch (dbError) {
        console.error('Falha ao salvar offline:', dbError);
        alert('❌ Falha no envio e não foi possível salvar localmente. Tente novamente.');
    }
}

// ── Inicialização ─────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    if (typeof oq_inicializar === 'function') oq_inicializar();

    carregarFuncionarios();
    inicializarAbas();
    inicializarAbaCI();

    document.getElementById('buscaInput').addEventListener('input', (e) => {
        renderizarFuncionarios(e.target.value);
    });

    document.getElementById('limparSelecaoBtn').addEventListener('click', () => {
        funcionariosSelecionados = [];
        atualizarInterfaceSelecao();
    });

    document.getElementById('entregaMultiplaBtn').addEventListener('click', () => {
        if (funcionariosSelecionados.length > 0)
            verificarPendenciaAntesDaEntrega(funcionariosSelecionados);
    });

    document.getElementById('devolucaoMultiplaBtn').addEventListener('click', () => {
        if (funcionariosSelecionados.length > 0)
            iniciarOperacao(funcionariosSelecionados, 'devolucao');
    });

    // Modal de tamanho
    document.getElementById('cancelarTamanhoBtn').addEventListener('click', () => {
        fecharModalTamanho();
        resetarSistema();
    });

    document.getElementById('avancarAssinaturaBtn').addEventListener('click', () => {
        fecharModalTamanho();
        abrirModalAssinatura();
    });

    // Modal de assinatura
    document.getElementById('limparAssinaturaBtn').addEventListener('click', limparAssinatura);

    document.getElementById('cancelarAssinaturaBtn').addEventListener('click', () => {
        fecharModalAssinatura();
        resetarSistema();
    });

    document.getElementById('confirmarAssinaturaBtn').addEventListener('click', confirmarAssinatura);
});
