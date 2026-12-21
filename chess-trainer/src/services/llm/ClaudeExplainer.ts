/**
 * Claude ile doğal dilde açıklama.
 * ÖNEMLİ TASARIM KURALI: Claude hamle hesaplamaz. Ona sadece motorun ürettiği
 * yapılandırılmış veri (MoveInsight) verilir ve bu veriyi bir öğretmen gibi anlatması istenir.
 *
 * Not: Anahtar tarayıcıda (IndexedDB) tutulur ve istek doğrudan tarayıcıdan gider.
 * Bu, kişisel kullanım için uygundur. Uygulama herkese açılırsa bu sınıf yerine
 * anahtarı sunucuda tutan bir proxy açıklayıcısı yazılmalıdır (Explainer portu aynı kalır).
 */
import Anthropic from '@anthropic-ai/sdk';
import type { ExplainContext, Explainer } from '@/domain/ports';
import type { LineInsight, MoveInsight } from '@/domain/explain/insight';
import { formatScore } from '@/domain/analysis/eval';
import { CLASS_LABEL, CONCEPT_LABEL, MOTIF_LABEL, PIECE_NAME } from '@/i18n/tr';

const SYSTEM_PROMPT = `Sen sabırlı bir satranç antrenörüsün ve Türkçe konuşuyorsun.
Sana bir hamle hakkında satranç motorunun (Stockfish) ürettiği veriler JSON olarak verilecek.
Görevin bu veriyi öğrencinin anlayacağı şekilde açıklamak:
- Hamlenin NEDEN iyi ya da kötü olduğunu fikir düzeyinde anlat (tehditler, taş aktivitesi, şah güvenliği, piyon yapısı, taktik motifler).
- "Bunu oynarsan rakip şunu yapar" mantığıyla çürütme varyantını adım adım açıkla.
- Daha iyi hamlenin hangi fikre dayandığını ve öğrencinin bir dahaki sefere hangi soruyu kendine sorması gerektiğini söyle.
Kurallar:
- SADECE verideki hamleleri ve varyantları kullan. Kendin yeni hamle, varyant veya değerlendirme UYDURMA.
- Veride olmayan bir şeyden emin değilsen bunu söyle.
- Kısa paragraflar kullan, en fazla 180 kelime. Hamleleri SAN notasyonuyla yaz.
- Öğrencinin reytingine uygun bir dil kullan; terimleri gerektiğinde bir cümleyle açıkla.`;

function lineForPrompt(l: LineInsight | undefined) {
  if (!l) return undefined;
  return {
    hamle: l.san,
    degerlendirme: formatScore(l.score),
    varyant: l.lineText,
    motifler: l.motifs.map((m) => ({
      tur: MOTIF_LABEL[m.kind],
      yapan: m.actor ? `${PIECE_NAME[m.actor.type]} (${m.actor.square})` : undefined,
      hedefler: m.targets.map((t) => `${PIECE_NAME[t.type]} (${t.square})`),
    })),
    konumsalKavramlar: l.concepts.map((c) => `${c.polarity === 'good' ? '+' : '-'} ${CONCEPT_LABEL[c.kind]}`),
    materyalFarki: l.materialSwing,
  };
}

/** Dil modeline gidecek veri — test edilebilmesi için ayrı fonksiyon. */
export function insightToPromptData(insight: MoveInsight, context?: ExplainContext) {
  return {
    pozisyonFEN: insight.fenBefore,
    hamleyiYapan: insight.mover === 'w' ? 'Beyaz' : 'Siyah',
    oynananHamle: insight.moveLabel,
    sinif: CLASS_LABEL[insight.classification],
    kazanmaYuzdesiKaybi: Math.round(insight.winPercentLoss),
    degerlendirmeOnce: formatScore(insight.evalBefore),
    degerlendirmeSonra: formatScore(insight.evalAfter),
    oyunEvresi: insight.phase,
    oynananHamleninMotifleri: lineForPrompt(insight.played)?.motifler,
    rakibinEnIyiCevabi: lineForPrompt(insight.refutation),
    motorunEnIyiHamlesi: lineForPrompt(insight.best),
    digerAdaylar: insight.alternatives.slice(1).map(lineForPrompt),
    asiliKalanTaslar: insight.hangingAfter.map((p) => `${PIECE_NAME[p.type]} (${p.square})`),
    kitap: insight.book,
    insanIstatistigi: insight.human,
    ogrenciReytingi: context?.rating,
  };
}

export class ClaudeExplainer implements Explainer {
  readonly id = 'claude';
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  }

  async explain(insight: MoveInsight, context?: ExplainContext): Promise<string> {
    const data = insightToPromptData(insight, context);
    const question = context?.question?.trim();
    const response = await this.client.beta.messages.create({
      model: this.model,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `Motor verisi:\n${JSON.stringify(data, null, 2)}\n\n${
            question ? `Öğrencinin sorusu: ${question}` : 'Bu hamleyi açıkla.'
          }`,
        },
      ],
    });
    if (response.stop_reason === 'refusal') throw new Error('Claude bu isteği yanıtlamadı.');
    const text = response.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('')
      .trim();
    if (!text) throw new Error('Claude boş yanıt döndürdü.');
    return text;
  }
}
