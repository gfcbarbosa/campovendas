# CampoVendas · GFB AGRO

App de cotações (padrão Calculadora GFB AGRO), vendas, entregas e metas.

Novidades: **Barter** em cada cotação (sacas de soja/milho com Funrural e Senar, folha × nota lado a lado e custo por hectare) e **Receitas agronômicas** (Mais → Receitas agronômicas), com plano por operação, conferência com a cotação e PDF da receita. **Análise de solo** (Início ou Mais; software Fertilidade do Solo Cerrado). **Comissão por nota fiscal** (Painel ou Mais): regras por segmento editáveis. **Calculadora de preço** (Início ou Mais): preço à vista e a prazo pela regra GFB, sem criar cotação. **Calculadora financeira** (Início ou Mais): juros compostos para levar um valor ao futuro ou trazer para hoje.

**Abrir o app:** https://gfcbarbosa.github.io/campovendas/

- **Instalar:** abra https://gfcbarbosa.github.io/campovendas/?instalar=1 — o app mostra o passo a passo do seu aparelho (iPhone, iPad, Mac, Android/PC), com QR code para abrir no celular. Também em Mais → Instalar o app, ou no botão "Instalar o app neste aparelho" da tela de login.
  - iPhone/iPad (Safari): Compartilhar → "Adicionar à Tela de Início" → deixe ligado "Abrir como App Web" → Adicionar.
  - Mac (Safari, macOS 14+): Arquivo → "Adicionar ao Dock". Chrome/Edge: ícone de instalar no fim da barra de endereço.
- **Onde ficam os dados:** em cada aparelho (funciona sem internet) e na sua conta na nuvem (Supabase), que mantém todos os aparelhos iguais. Nada de cliente ou venda fica neste repositório.
- **Backup:** Mais → Backup e Excel. O arquivo inclui cadastros, fotos, análises de solo, documentos e notas fiscais, e o app avisa se faltou algum.
- **Números de cotação e venda:** o primeiro aparelho segue 0001, 0002…; os outros usam uma letra (B0001, C0001…), para nunca repetir.

## Para quem mexe no código

- Ao mudar o `index.html`, atualize o `CACHE` no `sw.js` com `node tests/versao.js`. É isso que faz os aparelhos receberem a versão nova.
- Testes (nuvem simulada, dados fictícios): `node tests/dados.js`, `node tests/abertura.js`, `node tests/arrastar.js`, `node tests/telas.js`, `node tests/cotacao.js`, `node tests/barter.js` e `node tests/metas.js`. Precisam do Playwright.
- `supabase/conferir-acesso.sql` mostra se cada conta só enxerga os próprios dados. Só lê, não altera nada.
