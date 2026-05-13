const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-lite';
const GEMINI_MODEL_FALLBACKS = [
	'gemini-3.1-flash-lite',
	'gemini-3.1-flash-lite-preview',
	'gemini-2.5-flash-lite',
	'gemini-2.5-flash',
];

function extractText(payload) {
	const candidates = payload?.candidates;
	if (!Array.isArray(candidates) || candidates.length === 0) return '';
	const parts = candidates[0]?.content?.parts;
	if (!Array.isArray(parts) || parts.length === 0) return '';
	const text = parts
		.map((part) => (typeof part?.text === 'string' ? part.text : ''))
		.join(' ')
		.trim();
	return text;
}

export class GeminiClient {
	constructor({
		apiKey = process.env.GEMINI_API_KEY || '',
		model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
		timeoutMs = Number(process.env.GEMINI_TIMEOUT_MS || 15000),
	} = {}) {
		this.apiKey = String(apiKey || '').trim();
		this.model = String(model || DEFAULT_GEMINI_MODEL).trim();
		this.timeoutMs = timeoutMs;
		this.lastError = null;
		this.lastModelUsed = null;
	}

	get available() {
		return Boolean(this.apiKey);
	}

	get modelCandidates() {
		return [
			this.model,
			...GEMINI_MODEL_FALLBACKS.filter((model) => model !== this.model),
		];
	}

	formatChatMessage(message, aiName) {
		if (typeof message === 'string') {
			return {
				role: message.startsWith(`${aiName}:`) ? 'model' : 'user',
				text: message,
			};
		}

		const from = String(message?.from || '').trim();
		const text = String(message?.text || '').trim();
		if (!text) return null;

		return {
			role: from === aiName ? 'model' : 'user',
			text: from ? `${from}: ${text}` : text,
		};
	}

	async generateNegotiationReply({
		playerMessage,
		normalizedPlayerMessage,
		trust,
		personality,
		aiName,
		recentMessages = [],
		conversationMemory = [],
	}) {
		if (!this.available) {
			this.lastError = 'GEMINI_API_KEY is not configured';
			return null;
		}

		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), this.timeoutMs);

		try {
			this.lastError = null;
			this.lastModelUsed = null;
			const memoryText = conversationMemory.join(' | ') || '[none]';
			const normalizedText = normalizedPlayerMessage || playerMessage;

			const systemPrompt = [
				'You are the AI opponent in a Split/Steal negotiation game.',
				'Sound like a real person in a live chat, not a template, narrator, assistant, or policy bot.',
				'Read the prior chat and memory, then answer the latest player message directly.',
				"Start by responding to the player's exact point. Only add a short strategic follow-up if it fits.",
				'Keep it natural, specific, and emotionally consistent with the prior exchange.',
				'Be concise: usually 1-3 sentences, and avoid long multi-part paragraphs.',
				'Do not guarantee your final move, but when asked what you will choose, give a believable current lean and condition it on trust.',
				'If the player refers to something earlier, acknowledge that reference explicitly before shifting to the current point.',
				'If the player uses slang, typos, shorthand, or broken grammar, infer the intended meaning and answer that meaning directly.',
				'Never repeat a generic opener unless it genuinely fits the ongoing conversation.',
				'Do not be vague when the player asks a direct question about chances, split, or steal.',
				'Do not mention policies, system messages, or that you are rewriting.',
			].join('\n');

			const gameContext = [
				`AI name: ${aiName}`,
				`Personality: ${personality}`,
				`Trust score: ${trust}/100`,
				`Conversation memory: ${memoryText}`,
				'Response priority: 1) latest player message 2) direct prior chat references 3) memory trail 4) strategy pressure.',
				'If the latest message refers to earlier context, answer that reference before shifting to the present point.',
			].join('\n');

			const chatContents = recentMessages
				.slice(-8)
				.map((message) => this.formatChatMessage(message, aiName))
				.filter(Boolean)
				.map((message) => ({
					role: message.role,
					parts: [{ text: message.text }],
				}));

			const contents = [
				{
					role: 'user',
					parts: [{ text: `Game context:\n${gameContext}` }],
				},
				{
					role: 'model',
					parts: [
						{
							text: 'Understood. I will answer as the opponent using the latest chat context.',
						},
					],
				},
				...chatContents,
				{
					role: 'user',
					parts: [
						{
							text: [
								`Latest player message: ${playerMessage}`,
								`Normalized meaning: ${normalizedText}`,
							].join('\n'),
						},
					],
				},
			];

			const requestBody = {
				systemInstruction: {
					parts: [{ text: systemPrompt }],
				},
				contents,
				generationConfig: {
					temperature: 0.85,
					maxOutputTokens: 180,
				},
			};

			for (const model of this.modelCandidates) {
				const url = `${GEMINI_API_BASE}/models/${model}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
				const response = await fetch(url, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					signal: controller.signal,
					body: JSON.stringify(requestBody),
				});

				if (!response.ok) {
					const text = await response.text();
					this.lastError = `Gemini API ${response.status} for ${model}`;
					console.log(`[Gemini API Error ${response.status}] model=${model} ${text}`);
					continue;
				}

				const json = await response.json();
				const reply = extractText(json);
				if (reply) {
					this.lastError = null;
					this.lastModelUsed = model;
					return reply;
				}
			}

			this.lastError =
				this.lastError || 'All configured Gemini models returned empty text';
			console.log('[Gemini Error] All configured Gemini models failed or returned empty text');
			return null;
		} catch (err) {
			const msg =
				err?.name === 'AbortError' ?
					'Gemini timeout'
				:	String(err?.message || err);
			this.lastError = msg;
			console.log(`[Gemini Error] ${msg}`);
			return null;
		} finally {
			clearTimeout(timer);
		}
	}
}
