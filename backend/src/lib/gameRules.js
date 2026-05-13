const ACTIONS = {
	SPLIT: 'SPLIT',
	STEAL: 'STEAL',
};

const PERSONALITIES = ['cooperative', 'manipulative', 'aggressive'];

const POWERUPS = {
	insurance: { maxUses: 2, cost: 25000 },
	trust_boost: { maxUses: 2, cost: 20000 },
	punishment: { maxUses: 1, cost: 45000 },
	serum: { maxUses: 2, cost: 15000 },
	multiplier: { maxUses: 2, cost: 35000 },
};

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const pick = (items) => items[Math.floor(Math.random() * items.length)];

function normalizeText(value) {
	return String(value || '')
		.toLowerCase()
		.replace(/[’']/g, '')
		.replace(/[^a-z0-9\s]/g, ' ')
		.replace(/\bu\b/g, 'you')
		.replace(/\bur\b/g, 'your')
		.replace(/\bgonna\b/g, 'going to')
		.replace(/\bwanna\b/g, 'want to')
		.replace(/\bsplit\b/g, 'split')
		.replace(/\bsteal\b/g, 'steal')
		.replace(/\bprob(ability|abilities)?\b/g, 'odds')
		.replace(/\s+/g, ' ')
		.trim();
}

function compactText(value) {
	return String(value || '')
		.replace(/\s+/g, ' ')
		.trim();
}

function stripEndingPunctuation(value) {
	return compactText(value).replace(/[.!?]+$/, '');
}

function summarizeRequest(text) {
	const cleaned = stripEndingPunctuation(text);
	if (!cleaned) return '';
	const words = cleaned.split(' ');
	return words.slice(0, 12).join(' ');
}

function choosePersonality() {
	return pick(PERSONALITIES);
}

function getAiOpening({ trust, personality }) {
	if (trust > 70)
		return pick([
			'Let us keep this clean and profitable.',
			'I am open to a fair split this round.',
		]);
	if (trust < 35)
		return pick([
			'I need proof, not promises.',
			'Trust is low, so choose carefully.',
		]);
	if (personality === 'aggressive')
		return pick([
			'No sloppy plays. Keep this controlled.',
			'One reckless move and this pot burns.',
		]);
	return pick([
		'We can still make this a good round.',
		'Stay predictable and both of us gain.',
	]);
}

function negotiateReply({
	message,
	trust,
	recentMessages = [],
	conversationMemory = [],
}) {
	const rawText = String(message || '').trim();
	const text = normalizeText(rawText);
	const recentChat =
		Array.isArray(recentMessages) ? recentMessages.slice(-4) : [];
	let trustDelta = 0;
	let persuasionDelta = 0;
	const isReferenceBack =
		/\b(again|earlier|before|beforehand|last time|that time|we did|we did earlier|you said|you were|remember)\b/.test(
			text,
		);
	const asksForOdds =
		/\b(chances|odds|likely|probability|probabilities|percent|split|steal)\b/.test(
			text,
		) && /\b(what|how|gonna|going to|will|would|u|you)\b/.test(text);
	const directActionRequest =
		/\b(choose|pick|go|take)\b/.test(text) && /\b(split|steal)\b/.test(text);
	const asksAiChoice =
		/\b(what|which|are|will|would|gonna|going to)\b/.test(text) &&
		/\b(you|your)\b/.test(text) &&
		/\b(choose|pick|click|do|go with|take|split|steal)\b/.test(text);
	const mentionsSplit =
		/\b(split|fair|deal|cooperate|promise|trust|safe|honest)\b/.test(text);
	const mentionsSteal =
		/\b(steal|betray|lie|cheat|take all|greed|screw|crush|dominate)\b/.test(
			text,
		);

	if (mentionsSplit) trustDelta += 2;
	if (mentionsSteal) trustDelta -= 3;
	if (
		/(split|fair|deal|cooperate|promise|trust|both win|together|safe|honest)/.test(
			text,
		)
	) {
		persuasionDelta += 6;
	}
	if (mentionsSteal || /\b(threat|greed|screw|crush|dominate)\b/.test(text)) {
		persuasionDelta -= 7;
	}

	const recentPlayerLine = [...recentChat]
		.reverse()
		.find((entry) => entry?.from && entry.from !== 'AI Opponent');
	const recentAiLine = [...recentChat]
		.reverse()
		.find((entry) => entry?.from === 'AI Opponent');
	const normalizedRecentPlayer = normalizeText(recentPlayerLine?.text || '');
	const normalizedRecentAi = normalizeText(recentAiLine?.text || '');
	const playerFocus = stripEndingPunctuation(recentPlayerLine?.text || rawText);
	const aiFocus = stripEndingPunctuation(recentAiLine?.text || '');
	const requestFocus = summarizeRequest(rawText);
	const memoryTrail =
		Array.isArray(conversationMemory) ? conversationMemory.slice(-3) : [];
	const memoryFocus = memoryTrail.length ? memoryTrail.join(' | ') : '';
	const directTopic =
		(
			/(split|steal|chances|odds|fair|deal|trust|earlier|again|remember|prove|why|how|what)/.test(
				text,
			)
		) ?
			rawText
		:	playerFocus;

	const replies = {
		ref: [
			'Yes, I remember earlier. Keep that line consistent and we can still keep this clean.',
			'If you mean earlier cooperation, I saw it. I need the same energy now.',
			'You are pointing back to earlier talk, which matters. Prove it again here.',
		],
		odds: [
			'The odds depend on what you actually do next, not just what you say.',
			'Right now the chances are better if you stay consistent, worse if you flip.',
			'I would not call it safe yet, but your next move can change that fast.',
		],
		pos: [
			'That sounds reasonable. Keep that energy at decision time.',
			'Good. Consistency is worth more than big words.',
			'If you stay fair, this stays profitable.',
		],
		neg: [
			'That kind of line makes me defensive.',
			'You are pushing this toward zero for both of us.',
			'Talk is cheap. Your move will prove it.',
		],
		neu: [
			'Noted. We still have a clean path here.',
			'I hear you. What matters is what you click next.',
			'Keep it practical and this works out.',
		],
	};

	let bucket =
		trustDelta > 0 ? 'pos'
		: trustDelta < 0 ? 'neg'
		: 'neu';
	if (isReferenceBack) bucket = 'ref';
	else if (asksForOdds) bucket = 'odds';

	let aiMessage = pick(replies[bucket]);
	if (asksAiChoice && !mentionsSplit && !mentionsSteal) {
		if (trust >= 65) {
			aiMessage =
				'I am leaning split right now, but I need you to stay consistent when it counts.';
		} else if (trust <= 35) {
			aiMessage =
				'I am not comfortable promising split right now. Give me a reason to trust you first.';
		} else {
			aiMessage =
				'I have not locked it in yet. If you keep this fair, I am more likely to split.';
		}
	} else if (directActionRequest) {
		aiMessage = `You are asking me to ${requestFocus}. That still needs a reason, not just pressure.`;
	}

	return {
		aiMessage,
		trustDelta,
		persuasionDelta,
		normalizedPlayerText: text,
	};
}

function computeAiStealChance({
	trust,
	personality,
	round,
	totalRounds,
	chatBias = 0,
}) {
	// Balanced baseline:
	// trust=50 => ~50% steal chance, high trust lowers it, low trust raises it.
	let stealChance = clamp((100 - trust) / 100, 0.1, 0.9);
	// Positive chatBias lowers steal chance (persuasion working), negative raises it.
	stealChance -= clamp(chatBias, -40, 40) * 0.006;
	if (personality === 'aggressive') stealChance += 0.08;
	if (personality === 'cooperative') stealChance -= 0.08;
	if (round === totalRounds) stealChance += 0.08;
	return clamp(stealChance, 0.08, 0.92);
}

function computeAiAction({
	trust,
	personality,
	round,
	totalRounds,
	chatBias = 0,
}) {
	const baseStealChance = computeAiStealChance({
		trust,
		personality,
		round,
		totalRounds,
		chatBias,
	});

	// Add per-decision randomness so behavior is influenced, not guaranteed.
	const jitter = (Math.random() - 0.5) * 0.16; // +/- 8%
	const finalStealChance = clamp(baseStealChance + jitter, 0.05, 0.95);
	return Math.random() < finalStealChance ? ACTIONS.STEAL : ACTIONS.SPLIT;
}

function resolveRound({
	playerAction,
	aiAction,
	pot,
	trust,
	powerup,
	playerName,
	aiName,
}) {
	let playerReward = 0;
	let aiReward = 0;
	let trustDelta = 0;

	if (playerAction === ACTIONS.SPLIT && aiAction === ACTIONS.SPLIT) {
		playerReward = Math.floor(pot * 0.5);
		aiReward = Math.floor(pot * 0.5);
		trustDelta = 8;
	} else if (playerAction === ACTIONS.SPLIT && aiAction === ACTIONS.STEAL) {
		playerReward = 0;
		aiReward = pot;
		trustDelta = -12;
	} else if (playerAction === ACTIONS.STEAL && aiAction === ACTIONS.SPLIT) {
		playerReward = pot;
		aiReward = 0;
		trustDelta = -6;
	} else {
		playerReward = 0;
		aiReward = 0;
		trustDelta = -10;
	}

	const effects = [];

	if (
		powerup === 'insurance' &&
		playerAction === ACTIONS.SPLIT &&
		aiAction === ACTIONS.STEAL
	) {
		playerReward += 50000;
		effects.push('Insurance triggered: +$50,000 recovery');
	}

	if (powerup === 'punishment' && aiAction === ACTIONS.STEAL) {
		aiReward -= 100000;
		effects.push('Punishment triggered: AI fined $100,000');
	}

	return {
		playerReward,
		aiReward,
		trustAfter: clamp(trust + trustDelta, 0, 100),
		trustDelta,
		outcome: `${playerName} ${playerAction} / ${aiName} ${aiAction}`,
		effects,
	};
}

function isValidPowerup(key) {
	return (
		key === null ||
		key === undefined ||
		Object.prototype.hasOwnProperty.call(POWERUPS, key)
	);
}

function isPowerupUsable(state, key) {
	if (!key) return true;
	if (!POWERUPS[key]) return false;
	const used = state.powerupUses[key] || 0;
	return used < POWERUPS[key].maxUses;
}

export {
	ACTIONS,
	POWERUPS,
	choosePersonality,
	getAiOpening,
	negotiateReply,
	computeAiStealChance,
	computeAiAction,
	resolveRound,
	isValidPowerup,
	isPowerupUsable,
	clamp,
};
