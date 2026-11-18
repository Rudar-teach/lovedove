// Spicy Games — adult-themed couple games (suggestive, not explicit)

export type SpicyGameType =
  | 'quiz' | 'wouldRather' | 'charades' | 'truth' | 'dare' | 'story' | 'riddle' | 'reaction' | 'memory';

export interface SpicyGameDef {
  slug: string;
  name: string;
  tagline: string;
  type: SpicyGameType;
  emoji: string;
  gradient: string;
  category: 'Spicy' | 'Truth' | 'Dare' | 'Romance' | 'Party' | 'Couple';
  description: string;
  content: SpicyContent;
}

export interface SpicyContent {
  questions?: SpicyQuestion[];
  wouldRathers?: SpicyWould[];
  charades?: SpicyCharade[];
  truths?: string[];
  dares?: string[];
  storySteps?: SpicyStoryStep[];
  riddles?: SpicyRiddle[];
  reactions?: SpicyReaction[];
  pairs?: SpicyPair[];
}

export interface SpicyQuestion {
  q: string;
  options: string[];
  correct: number;
  hint?: string;
  funFact?: string;
}

export interface SpicyWould {
  a: string;
  b: string;
  aWin: string;
  bWin: string;
}

export interface SpicyCharade {
  prompt: string;
  answer: string;
  hint?: string;
}

export interface SpicyStoryStep {
  line: string;
}

export interface SpicyRiddle {
  riddle: string;
  answer: string;
  hint: string;
}

export interface SpicyReaction {
  prompt: string;
  targetMs: number;
}

export interface SpicyPair {
  front: string;
  back: string;
  match: string;
}

/**
 * Spicy Duo — shared question pool for the two-device live-answer game.
 * Both partners answer the same question on their own devices; the pair
 * channel shows the answer the instant the other taps. The pool mixes the
 * spicy-21-questions and truth-or-spice voice: suggestive, playful, never explicit.
 */
export interface SpicyDuoQuestion {
  q: string;
  options: string[]; // exactly 4 — tap one on your device
  matchLine: string; // shown when both pick the SAME option
  mismatchLine: string; // shown when the two picks differ
}

export const SPICY_DUO_QUESTIONS: SpicyDuoQuestion[] = [
  {
    q: 'What is the single hottest memory of us so far?',
    options: ['Our first night', 'That spontaneous morning', 'The trip, obviously', 'A secret you will never say'],
    matchLine: 'Same fire — you remember exactly what I do 🔥',
    mismatchLine: 'Different flames... tell me which one you picked and make it up to me',
  },
  {
    q: 'What is the one thing you have always wanted to try with me?',
    options: ['A new adventure', 'A slow, long night', 'Surprise me', 'Too shy to say'],
    matchLine: 'We are on the same page — plan it tonight 🌙',
    mismatchLine: 'Guess what... maybe I will just have to show you instead 😏',
  },
  {
    q: 'When do you think about me the most?',
    options: ['Before sleep', 'First thing in the morning', 'In the middle of the day', 'When I am not around'],
    matchLine: 'You literally live in my head too 💭',
    mismatchLine: 'Interesting... so you think of me at a different hour than I do',
  },
  {
    q: 'What is your favorite way to be touched?',
    options: ['Slow and gentle', 'Firm and steady', 'Unexpected', 'I will not say'],
    matchLine: 'Same hands, same speed — teach me more about it 💫',
    mismatchLine: 'We like different touches... let us trade hands tonight',
  },
  {
    q: 'If tonight had no limits, what is the very first thing we do?',
    options: ['Lock the door', 'Light the candles', 'Turn off the phones', 'Start in the kitchen'],
    matchLine: 'Same ritual, same mood — tonight is decided 🕯️',
    mismatchLine: 'You and I start from completely different rooms... good thing we end in the same one',
  },
  {
    q: 'What turn-on of mine would I never guess?',
    options: ['My voice', 'My hands', 'My eyes', 'My patience'],
    matchLine: 'We share the same soft spot for each other 💕',
    mismatchLine: 'No way... you really do not know that one, do you? Tell me at dinner',
  },
  {
    q: 'Where would you take me right now if I let you choose?',
    options: ['Bed, obviously', 'The shower', 'A candlelit table', 'Nowhere — right here'],
    matchLine: 'Same destination, different paths — we will argue about the route 😘',
    mismatchLine: 'You and I pick completely different rooms. Pick one, I will come',
  },
  {
    q: 'What time is the hottest hour of the night?',
    options: ['Golden hour', 'After midnight', 'Before the alarm', 'Time is a suggestion'],
    matchLine: 'Clock in sync, plans in sync ⏰',
    mismatchLine: 'We live on different time zones... we will have to negotiate',
  },
  {
    q: 'What outfit do I look hottest in?',
    options: ['Nothing at all', 'A shirt that is too big', 'Something silky', 'Your favorite, clearly'],
    matchLine: 'We see the same silhouette 😏',
    mismatchLine: 'You see something I do not... wear that one tonight',
  },
  {
    q: 'What is the boldest move you have ever made with me?',
    options: ['A kiss out of nowhere', 'Words in the dark', 'An invitation I could not refuse', 'A surprise I still dream about'],
    matchLine: 'Same story, different details — tell me yours',
    mismatchLine: 'Your "boldest" is my "classic"... I like that',
  },
  {
    q: 'Do you prefer to lead or follow?',
    options: ['Lead', 'Follow', 'Switch', 'Surprise me'],
    matchLine: 'Same hands on the wheel 🎡',
    mismatchLine: 'One of us steers, the other navigates — let us find the gear tonight',
  },
  {
    q: 'What makes you melt instantly?',
    options: ['Eye contact', 'A hand on my waist', 'My laugh', 'The way you say my name'],
    matchLine: 'We melt at the exact same trigger 🫠',
    mismatchLine: 'Different buttons... good thing I like pressing both',
  },
  {
    q: 'Which movie scene would you try with me?',
    options: ['The elevator', 'The rooftop at night', 'The rain scene', 'The slow dance'],
    matchLine: 'Same screen, same scene 🎬',
    mismatchLine: 'Different movie, same ending — you will have to win the argument',
  },
  {
    q: 'How long can we go without touching?',
    options: ['Ten seconds', 'An hour', 'A whole day', 'Until I cannot take it'],
    matchLine: 'Same patience, same tension ⏳',
    mismatchLine: 'You are a different kind of patient than I am... test me',
  },
  {
    q: 'What would you whisper to each other at midnight?',
    options: ['I dream about you', 'I can barely wait', 'You are on my mind', 'Say it with a kiss'],
    matchLine: 'Same whisper, same timing 🌙',
    mismatchLine: 'Two different secrets, one midnight — swap them after dinner',
  },
  {
    q: 'What is your biggest fear in the bedroom?',
    options: ['Doing it wrong', 'You think I am boring', 'Losing control', 'Nothing at all'],
    matchLine: 'Same worry, same relief — let us set it aside tonight',
    mismatchLine: 'Different ghosts... tell me which one you see and I will help',
  },
  {
    q: 'What would you try if we had a whole weekend alone?',
    options: ['A slow, long build', 'A bold first move', 'A surprise for each other', 'An evening of just us'],
    matchLine: 'Same weekend, same plan — let us book it',
    mismatchLine: 'Different weekends, same couple — split the difference',
  },
  {
    q: 'Which sense turns you on most?',
    options: ['Touch', 'Sound', 'Sight', 'Smell'],
    matchLine: 'Same sense, same spark — lean in tonight',
    mismatchLine: 'You see it, I hear it (or vice versa) — a full-senses night',
  },
  {
    q: 'What is the one thing you have never told me about us?',
    options: ['A fantasy I have never shared', 'A fear I keep quiet', 'A secret I saved for later', 'Nothing is really hidden'],
    matchLine: 'We are as open with each other as we think 🤍',
    mismatchLine: 'Something is on the table — say it out loud',
  },
];

/**
 * The Spicy Duo game definition. Its `content` is empty — the two-device
 * live flow is rendered by the room page (play-together) and the spicy
 * hub, not by SpicyGameRenderer. Listed after the classic games so the
 * hub shows it, but it is not a single-device step game.
 */
export const SPICY_DUO_DEF: SpicyGameDef = {
  slug: 'spicy_duo',
  name: 'Spicy Duo — Live Answers',
  tagline: 'Answer the same question, together, live',
  type: 'quiz',
  emoji: '💞',
  gradient: 'from-pink-500 to-rose-600',
  category: 'Couple',
  description: 'Both partners answer the same spicy question on their own devices. The instant your partner taps, you see it. Match their energy, finish the round, and see your sync %. 18+ only.',
  content: {},
};

export const SPICY_GAMES: SpicyGameDef[] = [
  {
    slug: 'truth-or-spice',
    name: 'Truth or Spice',
    tagline: 'Spicy truths only',
    type: 'truth',
    emoji: '🔥',
    gradient: 'from-pink-500 to-rose-600',
    category: 'Truth',
    description: 'Answer the spiciest questions or take the dare. No boring truths allowed.',
    content: {
      truths: [
        'What is the wildest place you have ever thought about getting intimate?',
        'What is the one thing I do that drives you absolutely crazy?',
        'Have you ever fantasized about someone else while with me?',
        'What is your favorite thing about my body?',
        'What is the most daring thing you want us to try?',
        'Do you prefer morning or night intimacy?',
        'What is your biggest secret fantasy?',
        'What is the sexiest outfit you have ever worn for me?',
        'Where on my body do you love kissing most?',
        'What is your go-to move when things get hot?',
        'Have you ever had a dream about us that shocked you?',
        'What is the most sensitive spot on your body?',
        'Do you want me to be more dominant or more gentle?',
        'What is the spiciest compliment I have ever given you?',
        'Do you ever get jealous when I look at someone else?',
        'Which part of me do you think about when you are away?',
        'Have you ever rehearsed a kiss before it happened?',
        'What is the one move of yours that always gets to me?',
        'If we could only have one evening a month together, how would we spend it?',
        'What is the flirty thing I do that I do not know I do?',
        'When do you feel the most desired by me?',
        'What is the most romantic dare you have ever given me?',
        'Have you ever pretended to fall asleep so I would kiss you first?',
      ],
      wouldRathers: [
        { a: 'Be slowly teased all night', b: 'Be surprised fast and bold', aWin: 'The slow burn wins', bWin: 'The fast burn wins' },
        { a: 'Kiss me first', b: 'Make me kiss you first', aWin: 'You lead with your lips', bWin: 'You let me make the move' },
        { a: 'Whisper my name', b: 'Whisper your favorite thing about me', aWin: 'Simple and sweet', bWin: 'Details make it hotter' },
        { a: 'Candlelit and slow', b: 'Lights on and playful', aWin: 'Mystery lover', bWin: 'Playful lover' },
        { a: 'Start in the kitchen', b: 'Start at the door', aWin: 'Dinner first, then dessert', bWin: 'No small talk tonight' },
        { a: 'Hold eyes while we talk', b: 'Keep your eyes closed', aWin: 'Connection lover', bWin: 'Feeling first' },
        { a: 'Dance with me first', b: 'Skip straight to kissing', aWin: 'The slow burn', bWin: 'The fast burn' },
        { a: 'Be told exactly what I am doing', b: 'Discover it all yourself', aWin: 'You love words', bWin: 'You love surprises' },
      ],
    },
  },
  {
    slug: 'dare-drop',
    name: 'Dare Drop',
    tagline: 'Drop your inhibitions',
    type: 'dare',
    emoji: '💋',
    gradient: 'from-red-500 to-orange-600',
    category: 'Dare',
    description: 'Dares that will make you blush. Complete them or pass — but someone has to do it.',
    content: {
      dares: [
        'Kiss your partner for a full 10 seconds without pulling away.',
        'Whisper something very spicy in your partner\'s ear.',
        'Give your partner a slow massage for 2 minutes.',
        'Recreate your first kiss for us.',
        'Feed your partner something delicious.',
        'Dance seductively for your partner for 30 seconds.',
        'Write a short love note on your partner\'s skin.',
        'Do your best impression of your partner during intimacy.',
        'Stare into your partner\'s eyes without laughing for 60 seconds.',
        'Give your partner three compliments they have never heard before.',
        'Send your partner a very bold text right now.',
        'Blindfold your partner and make them guess what you are touching them with.',
        'Choose the playlist for our next intimate moment.',
        'Kiss your partner\'s favorite spot on their body.',
        'Do something completely unexpected — make your partner gasp.',
      ],
    },
  },
  {
    slug: 'love-positions-quiz',
    name: 'Love Positions Quiz',
    tagline: 'How adventurous are you?',
    type: 'quiz',
    emoji: '🌶️',
    gradient: 'from-purple-500 to-pink-600',
    category: 'Spicy',
    description: 'Answer questions about your adventurous side. Find out if you are a beginner or a pro.',
    content: {
      questions: [
        { q: 'Have you ever done it in a public place?', options: ['Never', 'Thought about it', 'Almost', 'Yes and loved it'], correct: 3, funFact: 'Many couples say public intimacy is on their bucket list.' },
        { q: 'How do you feel about roleplay?', options: ['Not for me', 'A little curious', 'Love the idea', 'Already have costumes'], correct: 3 },
        { q: 'Morning intimacy or late-night sessions?', options: ['Morning only', 'Night only', 'Both are great', 'Whenever the mood hits'], correct: 3 },
        { q: 'How important is foreplay to you?', options: ['Skip it', 'A little goes a long way', 'Essential', 'The main event'], correct: 3 },
        { q: 'How do you feel about shower intimacy?', options: ['Too slippery', 'Fun sometimes', 'Absolutely yes', 'Wet and wild'], correct: 3 },
        { q: 'What is your ideal weekend intimacy?', options: ['Quick and sweet', 'Slow and long', 'Marathon session', 'Surprise me'], correct: 3 },
        { q: 'Do you like to take control or be taken?', options: ['Always in control', 'Prefer control', 'Like switching', 'Love both equally'], correct: 3 },
        { q: 'How do you feel about a surprise date night?', options: ['Planned only', 'Surprises are hot', 'Both work', 'Depends on mood'], correct: 3 },
        { q: 'What turns you on most about our routine?', options: ['The familiarity', 'The surprises', 'The anticipation', 'All of it'], correct: 3 },
        { q: 'What is your love language in the bedroom?', options: ['Touch', 'Words', 'Eye contact', 'All of the above'], correct: 3 },
      ],
    },
  },
  {
    slug: 'kinky-would-you-rather',
    name: 'Kinky Would You Rather',
    tagline: 'Pick your pleasure',
    type: 'wouldRather',
    emoji: '🫦',
    gradient: 'from-rose-500 to-pink-500',
    category: 'Party',
    description: 'The most difficult choices you will ever make. Pick one and explain why.',
    content: {
      wouldRathers: [
        { a: 'Blindfolded the entire time', b: 'Gentle restraints the entire time', aWin: 'You like surprises', bWin: 'You like giving up control' },
        { a: 'In the kitchen', b: 'In the shower', aWin: 'Spontaneous chef', bWin: 'Soap and steam lover' },
        { a: 'Whisper sweet nothings', b: 'No talking at all', aWin: 'You love words', bWin: 'You let actions speak' },
        { a: 'All lights on', b: 'Candlelight only', aWin: 'Confident and bold', bWin: 'Mystery and mood' },
        { a: 'Morning intimacy', b: 'Late night sessions', aWin: 'Early bird gets it', bWin: 'Night owl energy' },
        { a: 'Slow and sensual', b: 'Fast and passionate', aWin: 'Tortoise lover', bWin: 'Hare energy' },
        { a: 'Try something new every week', b: 'Master your favorites', aWin: 'Adventure seeker', bWin: 'Quality over quantity' },
        { a: 'In a fancy hotel', b: 'At home in your bed', aWin: 'Luxury lover', bWin: 'Comfort is key' },
        { a: 'Roleplay a scenario', b: 'Just be yourselves', aWin: 'Actor at heart', bWin: 'Authentic connection' },
        { a: 'Music playing', b: 'Complete silence', aWin: 'Rhythm matters', bWin: 'Raw and real' },
        { a: 'Kiss in public if we get away with it', b: 'Save everything for private', aWin: 'Brave and bold', bWin: 'Patient and private' },
        { a: 'Be massaged slowly for an hour', b: 'Be chased around the room', aWin: 'The melt', bWin: 'The chase' },
        { a: 'Plan a surprise for me this week', b: 'Let me surprise you', aWin: 'Planner energy', bWin: 'Mystery lover' },
        { a: 'Text me something spicy during the day', b: 'Save it all for tonight', aWin: 'Constant spark', bWin: 'Anticipation queen' },
      ],
    },
  },
  {
    slug: 'couple-charades-hot',
    name: 'Couple Charades Hot',
    tagline: 'Act it out — no words',
    type: 'charades',
    emoji: '🎭',
    gradient: 'from-violet-500 to-purple-600',
    category: 'Party',
    description: 'Charades with a spicy twist. Act out the prompt — your partner guesses before you reveal.',
    content: {
      charades: [
        { prompt: 'Act out a candlelit dinner that turns into something else', answer: 'Romantic dinner gone spicy', hint: 'Two words: food and fun' },
        { prompt: 'Mime taking a shower together', answer: 'Shower scene', hint: 'Water, soap, steam' },
        { prompt: 'Act out a massage that goes further', answer: 'Massage gone wild', hint: 'It starts relaxing and ends... different' },
        { prompt: 'Mime waking up next to each other on vacation', answer: 'Hotel morning', hint: 'No alarm clocks here' },
        { prompt: 'Act out a movie night that turns into movie-plus', answer: 'Netflix and chill', hint: 'The most famous euphemism' },
        { prompt: 'Mime getting caught in the rain', answer: 'Wet and wild', hint: 'Clothes come off' },
        { prompt: 'Act out a slow dance that gets faster', answer: 'Dancing to something else', hint: 'The floor moves' },
        { prompt: 'Mime a road trip with a private moment', answer: 'Backseat adventure', hint: 'Not driving' },
        { prompt: 'Act out sneaking around the house', answer: 'Hide and seek love', hint: 'Quiet, careful, excited' },
        { prompt: 'Mime a bubble bath for two', answer: 'Bubble fun', hint: 'Soap, bubbles, and bubbles' },
      ],
    },
  },
  {
    slug: 'spice-riddles',
    name: 'Spice Riddles',
    tagline: 'Solve the naughty riddles',
    type: 'riddle',
    emoji: '🧩',
    gradient: 'from-fuchsia-500 to-pink-600',
    category: 'Couple',
    description: 'Riddles with a spicy twist. The answers will make you blush.',
    content: {
      riddles: [
        { riddle: 'I am soft, warm, and loved by both. I grow tighter when excited. What am I?', answer: 'A hug', hint: 'Nothing dirty — just affection' },
        { riddle: 'I have rings but no fingers, I have a bed but never sleep. What am I?', answer: 'A mattress', hint: 'Think about where couples spend time' },
        { riddle: 'I am wet before I am used, dry after I am done. What am I?', answer: 'A towel', hint: 'Think about the bathroom' },
        { riddle: 'The more you take, the more you leave behind. What am I?', answer: 'Footsteps', hint: 'Romantic walk on the beach' },
        { riddle: 'I have cities, but no houses. I have mountains, but no trees. What am I?', answer: 'A map', hint: 'Where would you plan your dream date?' },
        { riddle: 'I have legs but cannot walk. I have a back but no spine. What am I?', answer: 'A chair', hint: 'Think about bedroom furniture' },
        { riddle: 'I go up and down but never move. What am I?', answer: 'Stairs', hint: 'Every building has me' },
        { riddle: 'I am full of holes but still hold water. What am I?', answer: 'A sponge', hint: 'Think about the bathroom' },
      ],
    },
  },
  {
    slug: 'love-reaction-test',
    name: 'Love Reaction Test',
    tagline: 'Tap when you feel it',
    type: 'reaction',
    emoji: '⚡',
    gradient: 'from-amber-500 to-red-600',
    category: 'Spicy',
    description: 'Test your reactions with intimate prompts. Tap when the screen turns green.',
    content: {
      reactions: [
        { prompt: 'Your partner says "Come here now"', targetMs: 350 },
        { prompt: 'Your partner whispers in your ear', targetMs: 400 },
        { prompt: 'Unexpected kiss on the neck', targetMs: 300 },
        { prompt: 'Partner says "I want to try something new"', targetMs: 380 },
        { prompt: 'Romantic dinner ends with...', targetMs: 420 },
        { prompt: 'Partner sends a spicy text mid-day', targetMs: 500 },
        { prompt: 'Weekend alone, no plans, just us', targetMs: 350 },
        { prompt: 'Partner wears that outfit', targetMs: 280 },
      ],
    },
  },
  {
    slug: 'naughty-memory-match',
    name: 'Naughty Memory Match',
    tagline: 'Find the spicy pairs',
    type: 'memory',
    emoji: '💕',
    gradient: 'from-pink-600 to-rose-700',
    category: 'Couple',
    description: 'Memory match with intimate symbols. Find all the pairs together.',
    content: {
      pairs: [
        { front: '💋', back: 'Kiss', match: 'romance' },
        { front: '🌹', back: 'Rose', match: 'romance' },
        { front: '🔥', back: 'Fire', match: 'spice' },
        { front: '🫦', back: 'Bite', match: 'spice' },
        { front: '💘', back: 'Cupid', match: 'love' },
        { front: '🥵', back: 'Hot', match: 'spice' },
        { front: '💝', back: 'Gift', match: 'romance' },
        { front: '💜', back: 'Desire', match: 'spice' },
        { front: '💖', back: 'Heart', match: 'love' },
        { front: '😘', back: 'Wink', match: 'romance' },
        { front: '🫠', back: 'Melting', match: 'spice' },
        { front: '✨', back: 'Spark', match: 'love' },
      ],
    },
  },
  {
    slug: 'dark-truths',
    name: 'Dark Truths',
    tagline: 'The truths we hide',
    type: 'truth',
    emoji: '🖤',
    gradient: 'from-gray-700 to-pink-900',
    category: 'Truth',
    description: 'Deep, dark, delicious truths. Only for couples who are really close.',
    content: {
      truths: [
        'What is the darkest thought you have ever had about us?',
        'Have you ever been jealous of one of my friends?',
        'What is one thing you hide from me?',
        'Do you ever compare me to your exes?',
        'What is the biggest misunderstanding between us?',
        'What is your biggest insecurity around me?',
        'What is the most selfish thing you want from me?',
        'What would you never admit to your parents about us?',
        'Do you ever get bored in our relationship?',
        'What is the hardest thing to forgive about me?',
        'Have you ever kept a secret from me to protect me?',
        'What is a fight we had that you still think about?',
      ],
    },
  },
  {
    slug: 'bold-dares',
    name: 'Bold Dares',
    tagline: 'No chickening out',
    type: 'dare',
    emoji: '💪',
    gradient: 'from-red-600 to-pink-600',
    category: 'Dare',
    description: 'Dares for bold couples. Step outside your comfort zone together.',
    content: {
      dares: [
        'Send your partner a spicy photo right now.',
        'Take a shower together and wash each other.',
        'Cook together while dressed up in each other\'s clothes.',
        'Write a love poem on the bathroom mirror.',
        'Roleplay meeting at a bar for the first time.',
        'Give your partner an unforgettable lap dance.',
        'Recreate your hottest memory together.',
        'Make a bucket list of 10 things to try together.',
        'Blindfold your partner and explore them for 3 minutes.',
        'Send a voice note of something spicy you want to do.',
        'Wear your partner\'s favorite outfit for the evening.',
        'Go 24 hours with one rule: say yes to each other.',
      ],
    },
  },
  {
    slug: 'spicy-love-story',
    name: 'Spicy Love Story',
    tagline: 'Write your wildest chapter',
    type: 'story',
    emoji: '📖',
    gradient: 'from-purple-600 to-rose-600',
    category: 'Couple',
    description: 'Build a spicy love story together, one line at a time. See where your imagination takes you.',
    content: {
      storySteps: [
        { line: 'It was a dark and stormy night. We were alone in the cabin and...' },
        { line: 'The door creaked open and I saw...' },
        { line: 'Without saying a word, I reached for...' },
        { line: 'The tension was unbearable, so I decided to...' },
        { line: 'What happened next was something we would never forget...' },
        { line: 'As the night went on, we discovered...' },
        { line: 'In the morning, we both knew...' },
        { line: 'And that is how we found...' },
      ],
    },
  },
  {
    slug: 'intimacy-quiz',
    name: 'Intimacy Quiz',
    tagline: 'How well do you really know each other?',
    type: 'quiz',
    emoji: '💖',
    gradient: 'from-pink-500 to-purple-600',
    category: 'Couple',
    description: 'Questions about intimacy, preferences, and desires. Find out how well you really know your partner.',
    content: {
      questions: [
        { q: 'What is your partner\'s biggest turn-on?', options: ['I know', 'Maybe', 'I have no idea', 'I will ask after this'], correct: 1, hint: 'Be honest, not confident' },
        { q: 'How often does your partner think about intimacy?', options: ['Rarely', 'Sometimes', 'Often', 'Constantly'], correct: 3 },
        { q: 'What is your partner\'s favorite time of day?', options: ['Morning', 'Afternoon', 'Evening', 'Late night'], correct: 3 },
        { q: 'Does your partner like to lead or follow?', options: ['Lead', 'Follow', 'Switch', 'Depends on mood'], correct: 3 },
        { q: 'What makes your partner feel most desired?', options: ['Words', 'Touch', 'Gifts', 'Time together'], correct: 1 },
        { q: 'How would you describe your partner\'s adventurous level?', options: ['Shy', 'Moderate', 'Adventurous', 'Wild'], correct: 3 },
        { q: 'What makes your partner feel most loved right now?', options: ['A hug', 'A compliment', 'A surprise date', 'Quality time'], correct: 3 },
        { q: 'What does your partner love most about intimate moments?', options: ['The passion', 'The connection', 'The spontaneity', 'The comfort'], correct: 3 },
      ],
    },
  },
  {
    slug: 'secret-fantasies',
    name: 'Secret Fantasies',
    tagline: 'Share your deepest desires',
    type: 'truth',
    emoji: '🌙',
    gradient: 'from-indigo-600 to-pink-600',
    category: 'Spicy',
    description: 'Share your secret fantasies in a safe space. This is just between you two.',
    content: {
      truths: [
        'What is a fantasy you have never told anyone about?',
        'What is the wildest location you have fantasized about?',
        'Do you have any secret turn-ons you have never told me?',
        'What is something you want me to do that you have not asked for?',
        'What is the kinkiest thought you have ever had about us?',
        'Do you ever imagine scenarios from movies or books with us?',
        'What is a fantasy that would make you blush to say out loud?',
        'Have you ever wanted to surprise me with something very bold?',
        'What is something you have always wanted to try but never said?',
        'Do you have a secret playlist for intimate moments?',
        'What is the first fantasy that ever crossed your mind about us?',
        'If there were no limits for one night, what would it look like?',
      ],
    },
  },
  {
    slug: 'love-dare-wheel',
    name: 'Love Dare Wheel',
    tagline: 'Spin and dare',
    type: 'dare',
    emoji: '🎡',
    gradient: 'from-rose-500 to-red-600',
    category: 'Dare',
    description: 'Spin the wheel and complete whatever dare it lands on. No excuses.',
    content: {
      dares: [
        'Kiss your partner wherever the wheel points on their body.',
        'Whisper your darkest fantasy in your partner\'s ear.',
        'Blindfold your partner and kiss them somewhere unexpected.',
        'Roleplay a fantasy for 2 full minutes.',
        'Feed your partner something delicious.',
        'Give your partner a lap dance in slow motion.',
        'Take a shower together right now.',
        'Send the spiciest text you can think of to your partner.',
        'Choose an item from the room and use it on your partner.',
        'Do your best impression of your partner at their most intimate.',
        'Kiss your partner\'s neck for a full minute.',
        'Recreate the most passionate scene from a movie.',
      ],
    },
  },
  {
    slug: 'naughty-emoji-quiz',
    name: 'Naughty Emoji Quiz',
    tagline: 'Decode the spice',
    type: 'quiz',
    emoji: '😘',
    gradient: 'from-pink-500 to-red-500',
    category: 'Party',
    description: 'Guess the naughty phrase from the emoji clues. The dirtier the better.',
    content: {
      questions: [
        { q: '🍆 + 💦 = ?', options: ['Cooking pasta', 'A garden', 'Midnight snack', 'You know it'], correct: 3 },
        { q: '🍑 + 👋 = ?', options: ['Greeting', 'Goodbye', 'Hello there', 'Spank alert'], correct: 3 },
        { q: '🛁 + 🕯️ + 👫 = ?', options: ['Bath time', 'Murder mystery', 'Spa day couple', 'Steamy relaxation'], correct: 3 },
        { q: '🍓 + 🍫 + 💋 = ?', options: ['Snack time', 'Romantic feast', 'Sensual dessert', 'Yummy'], correct: 2 },
        { q: '😉 + 👅 + 🔥 = ?', options: ['Fire hazard', 'Flirty', 'Spicy vibes', 'All of the above'], correct: 3 },
        { q: '🖐️ + ✋ = ?', options: ['High five', 'Double trouble', 'Five finger shuffle', 'Mystery'], correct: 2 },
        { q: '🍑 + 🥵 + 💋 = ?', options: ['Dessert', 'Hot stuff', 'Spicy kiss', 'Groceries'], correct: 2 },
        { q: '🚿 + 💦 + 🧼 = ?', options: ['Cleaning', 'Shower thoughts', 'Shower fun', 'Soap'], correct: 2 },
        { q: '🌹 + 💄 + 🎵 = ?', options: ['Date night', 'Makeup session', 'Lipstick and music date', 'Flower shop'], correct: 2 },
        { q: '🥵 + 🍦 + 🌪️ = ?', options: ['Ice cream day', 'Hot and cold treatment', 'Weather forecast', 'Dessert time'], correct: 2 },
      ],
    },
  },
  {
    slug: 'spicy-truth-bomb',
    name: 'Spicy Truth Bomb',
    tagline: 'Drop the truth, no mercy',
    type: 'truth',
    emoji: '💣',
    gradient: 'from-orange-500 to-red-600',
    category: 'Truth',
    description: 'Truths that hit hard. Are you ready for the real answers?',
    content: {
      truths: [
        'What is the kinkiest thing you have ever actually done?',
        'What is the one thing about me you would change if you could?',
        'What is your biggest regret in our relationship?',
        'What is the sexiest thing a stranger has ever done?',
        'What is your biggest turn-off that I do?',
        'Do you ever wish we were more adventurous?',
        'What is the most embarrassing thing that has happened in the bedroom?',
        'What is a boundary you have set but secretly want to cross?',
        'When was the last time you really missed me?',
        'What is something you have not forgiven me for yet?',
        'If we had a month with no phone, how would we fill it?',
        'What is the most honest thing you have never said to me?',
      ],
    },
  },
  {
    slug: 'couple-challenge',
    name: 'Couple Challenge',
    tagline: 'Can you both handle it?',
    type: 'dare',
    emoji: '🏆',
    gradient: 'from-red-500 to-pink-700',
    category: 'Dare',
    description: 'Challenges designed for couples. Push your limits together.',
    content: {
      dares: [
        'Remove an item of clothing every round until someone blushes.',
        'Kiss every part of your partner\'s body except the lips.',
        'Take turns describing your perfect intimate moment.',
        'Roleplay strangers meeting at a bar for the first time.',
        'Give your partner a full-body massage with something edible.',
        'Write your wildest fantasy on paper — then act out a tame version.',
        'Kiss your way from their neck to their toes.',
        'Blindfold your partner and tease them for 3 minutes.',
        'Both of you — write down a secret desire and swap papers.',
        'Do your best strip tease for your partner.',
        'Create a new move together and name it.',
        'Stay in eye contact and make each other laugh — no touching.',
      ],
    },
  },
  {
    slug: 'love-dare-chain',
    name: 'Love Dare Chain',
    tagline: 'One dare leads to another',
    type: 'dare',
    emoji: '⛓️',
    gradient: 'from-pink-600 to-red-700',
    category: 'Dare',
    description: 'Complete each dare to unlock the next one. The further you go, the spicier it gets.',
    content: {
      dares: [
        'Start with a kiss on the hand — next: kiss on the cheek.',
        'Next: kiss on the neck — next: whisper something spicy.',
        'Next: remove one item of clothing — next: kiss somewhere new.',
        'Next: use only your lips to explore — next: add your hands.',
        'Next: close your eyes — next: let your partner lead.',
        'Next: switch roles — next: try their favorite move.',
        'Next: add something unexpected from the room.',
        'Final dare: the move you have both been dreaming about.',
      ],
    },
  },
  {
    slug: 'hot-and-cold',
    name: 'Hot and Cold',
    tagline: 'Find the hidden spot',
    type: 'reaction',
    emoji: '🥶',
    gradient: 'from-cyan-500 to-pink-600',
    category: 'Spicy',
    description: 'One partner hides a kiss spot. The other searches. Hot means closer. Cold means farther.',
    content: {
      reactions: [
        { prompt: 'Partner hides a spot — you are ICE COLD', targetMs: 2000 },
        { prompt: 'Getting warmer...', targetMs: 1500 },
        { prompt: 'Hot! Almost there...', targetMs: 1000 },
        { prompt: 'BURNING! You found it!', targetMs: 500 },
      ],
    },
  },
  {
    slug: 'spicy-21-questions',
    name: 'Spicy 21 Questions',
    tagline: 'The classic, with a twist',
    type: 'truth',
    emoji: '🎯',
    gradient: 'from-rose-600 to-pink-700',
    category: 'Truth',
    description: '21 questions that go deeper than ever before. No safe answers allowed.',
    content: {
      truths: [
        'What is your favorite memory of us being intimate?',
        'What is something you have always wanted to try but been too shy to ask?',
        'How do you feel about surprises in the bedroom?',
        'What is your biggest turn-on that I might not know about?',
        'Have you ever had a fantasy about a specific scenario?',
        'What is the most adventurous thing you have ever done?',
        'Do you prefer morning or night intimacy?',
        'What is your favorite body part of mine?',
        'Have you ever wanted to be more dominant in the bedroom?',
        'What is the sexiest thing I have ever done?',
        'Do you like when I take control?',
        'What is something that instantly turns you on?',
        'Have you ever wanted to try it somewhere unusual?',
        'What is your favorite position?',
        'Do you ever think about us when I am not around?',
        'What is the most romantic thing I have ever done for you?',
        'Do you ever want to surprise me with something?',
        'What is your favorite way to be touched?',
        'Do you have any secret desires you have never shared?',
        'What makes you feel most connected to me?',
        'If you could have one night with no limits, what would it look like?',
        'Which of our nights did you talk about with a friend?',
        'What is the one thing I do that you secretly adore?',
        'Have you ever replayed a moment of us on a loop at 2am?',
        'What is your go-to way to build tension during the day?',
        'When did you first catch yourself wanting more?',
        'What is a boundary you want to cross together, slowly?',
        'Do you think we match better in the heat or in the calm?',
      ],
    },
  },
  {
    slug: 'dare-or-drink',
    name: 'Dare or Drink',
    tagline: 'The adult version',
    type: 'dare',
    emoji: '🍹',
    gradient: 'from-purple-600 to-rose-600',
    category: 'Party',
    description: 'Classic game with a spicy twist. Dare or sip — your choice, your consequence.',
    content: {
      dares: [
        'Take a sip off your partner\'s body.',
        'Remove one item of clothing.',
        'Kiss your partner somewhere they least expect it.',
        'Whisper your darkest secret.',
        'Send a spicy text to your partner right now.',
        'Do 10 slow, sensual push-ups on your partner.',
        'Make out with your partner for 30 seconds nonstop.',
        'Describe your favorite fantasy in detail.',
        'Give your partner a visible compliment with a kiss.',
        'Recreate the most passionate scene from a movie.',
        'Let your partner blindfold you and explore.',
        'Take a sip of anything — off your partner.',
      ],
    },
  },
  {
    slug: 'love-positions',
    name: 'Love Positions',
    tagline: 'How flexible are you?',
    type: 'quiz',
    emoji: '🧘',
    gradient: 'from-fuchsia-600 to-pink-600',
    category: 'Romance',
    description: 'Test your knowledge of intimate positions and find your flexibility level.',
    content: {
      questions: [
        { q: 'The Lotus position is best described as...', options: ['Very easy', 'Moderate', 'Challenging', 'Master level'], correct: 2 },
        { q: 'Which position is best for deep connection?', options: ['Standing', 'Missionary', 'Cowgirl', 'Spooning'], correct: 3 },
        { q: 'Standing positions require...', options: ['No balance', 'Some balance', 'Great balance', 'Core strength'], correct: 3 },
        { q: 'Which position is best for beginners?', options: ['The pretzel', 'Missionary', 'The bridge', 'The splitter'], correct: 1 },
        { q: 'Spooning is considered...', options: ['Boring', 'Intimate', 'Advanced', 'Impossible'], correct: 1 },
        { q: 'Reverse cowgirl requires...', options: ['Nothing special', 'Core strength', 'Gymnastics', 'A partner'], correct: 2 },
        { q: 'The best position for intimacy + eye contact is...', options: ['Standing', 'Missionary', 'Spooning', 'Lotus'], correct: 3 },
        { q: 'Which position burns the most calories?', options: ['Missionary', 'Cowgirl', 'Spooning', 'Standing'], correct: 3 },
      ],
    },
  },
  {
    slug: 'couple-truths',
    name: 'Couple Truths',
    tagline: 'Truths that bring you closer',
    type: 'truth',
    emoji: '💓',
    gradient: 'from-pink-500 to-rose-500',
    category: 'Truth',
    description: 'Intimate questions designed to bring you closer. Honest answers only.',
    content: {
      truths: [
        'What is the first thing you noticed about me?',
        'What is your favorite memory of our first date?',
        'What is one small thing I do that you love?',
        'When did you first realize you were falling for me?',
        'What is your favorite physical feature of mine?',
        'What is something I do that makes you feel safe?',
        'What is the most romantic thing I have ever done for you?',
        'When do you feel most connected to me?',
        'What is your favorite way I say I love you?',
        'What is a small habit of mine that you find adorable?',
        'What is the best gift I have ever given you?',
        'What is something you hope we never stop doing?',
      ],
    },
  },
  {
    slug: 'naughty-pictionary',
    name: 'Naughty Pictionary',
    tagline: 'Draw the unthinkable',
    type: 'charades',
    emoji: '🎨',
    gradient: 'from-pink-500 to-violet-600',
    category: 'Party',
    description: 'Pictionary with a naughty twist. Draw the prompt — your partner guesses the spicy word.',
    content: {
      charades: [
        { prompt: 'Draw: candlelit bubble bath for two', answer: 'Bubble bath', hint: 'Relaxation and romance' },
        { prompt: 'Draw: sunset beach kissing', answer: 'Beach kiss', hint: 'Sand, sun, and lips' },
        { prompt: 'Draw: surprise morning in bed', answer: 'Morning surprise', hint: 'No alarm clocks' },
        { prompt: 'Draw: slow dance in the kitchen', answer: 'Kitchen dance', hint: 'Cooking turned romantic' },
        { prompt: 'Draw: rose petals leading somewhere', answer: 'Petal path', hint: 'Romantic trail' },
        { prompt: 'Draw: champagne toast in bed', answer: 'Celebration in bed', hint: 'Bubbles and blankets' },
        { prompt: 'Draw: stolen kiss in the rain', answer: 'Rain kiss', hint: 'Wet weather romance' },
        { prompt: 'Draw: midnight snack together', answer: 'Midnight snack', hint: 'After-hours dining' },
        { prompt: 'Draw: surprise weekend getaway', answer: 'Weekend escape', hint: 'Packed bags and kisses' },
        { prompt: 'Draw: dancing with no music', answer: 'Silent dance', hint: 'Just the two of you' },
      ],
    },
  },
  {
    slug: 'spicy-love-story-2',
    name: 'Spicy Love Story 2',
    tagline: 'The sequel is hotter',
    type: 'story',
    emoji: '🌹',
    gradient: 'from-red-500 to-pink-600',
    category: 'Romance',
    description: 'The sequel is always better. Continue your spicy story where you left off.',
    content: {
      storySteps: [
        { line: 'Last night ended with us tangled in sheets and promises of more...' },
        { line: 'This morning, I woke up to the sound of...' },
        { line: 'You reached over and whispered...' },
        { line: 'I had no choice but to respond with...' },
        { line: 'The rest of the day was filled with...' },
        { line: 'By evening, we were back at it — this time with...' },
        { line: 'Neither of us expected...' },
        { line: 'And that is when we decided to...' },
      ],
    },
  },
  {
    slug: 'love-reaction-test-2',
    name: 'Love Reaction Test 2',
    tagline: 'Even faster reactions',
    type: 'reaction',
    emoji: '💫',
    gradient: 'from-yellow-500 to-red-600',
    category: 'Spicy',
    description: 'Level 2 of the reaction test. Faster prompts, hotter scenarios.',
    content: {
      reactions: [
        { prompt: 'Your partner appears in your favorite outfit', targetMs: 320 },
        { prompt: 'Unexpected kiss on the lips', targetMs: 280 },
        { prompt: 'Partner says "I have a surprise for you"', targetMs: 400 },
        { prompt: 'Weekend alone with no plans', targetMs: 350 },
        { prompt: 'Partner traces a finger down your spine', targetMs: 250 },
        { prompt: 'The door locks and it is just you two', targetMs: 300 },
        { prompt: 'Your partner winks at you across the room', targetMs: 450 },
        { prompt: 'Soft music starts playing and the lights dim', targetMs: 380 },
      ],
    },
  },
  {
    slug: 'spicy-memory-match',
    name: 'Spicy Memory Match',
    tagline: 'Match the intimate symbols',
    type: 'memory',
    emoji: '💝',
    gradient: 'from-rose-400 to-pink-600',
    category: 'Couple',
    description: 'Memory matching game with romantic and intimate symbols.',
    content: {
      pairs: [
        { front: '💋', back: 'Kiss', match: 'romance' },
        { front: '🌹', back: 'Rose', match: 'romance' },
        { front: '🔥', back: 'Fire', match: 'spice' },
        { front: '💘', back: 'Cupid', match: 'love' },
        { front: '🫦', back: 'Bite', match: 'spice' },
        { front: '🥵', back: 'Hot', match: 'spice' },
        { front: '💖', back: 'Heart', match: 'love' },
        { front: '😘', back: 'Kiss blow', match: 'romance' },
        { front: '🫠', back: 'Melting', match: 'spice' },
        { front: '💕', back: 'Two hearts', match: 'love' },
        { front: '💜', back: 'Desire', match: 'spice' },
        { front: '✨', back: 'Magic', match: 'romance' },
      ],
    },
  },
  {
    slug: 'truth-bomb',
    name: 'Truth Bomb',
    tagline: 'Drop a truth, get a dare',
    type: 'truth',
    emoji: '💥',
    gradient: 'from-orange-500 to-rose-600',
    category: 'Truth',
    description: 'Drop a truth bomb and your partner has to answer. The spicier the truth, the harder the dare.',
    content: {
      truths: [
        'What is the most scandalous thought you have had about me?',
        'Have you ever checked my phone when I was not looking?',
        'What is something you wish I did more of in the bedroom?',
        'What is the kinkiest thought you have ever had?',
        'Do you ever think about our first time?',
        'What is the most attractive thing about me physically?',
        'Have you ever wanted to surprise me in public?',
        'What is your biggest fantasy about us?',
        'Do you ever get jealous when I talk to others?',
        'What is one thing you would never admit to your friends about us?',
        'Have you ever wanted to try something that scared you?',
        'What is the most honest thing you have never said to me?',
      ],
    },
  },
  {
    slug: 'couple-dare-roulette',
    name: 'Couple Dare Roulette',
    tagline: 'Let fate decide',
    type: 'dare',
    emoji: '🎰',
    gradient: 'from-red-500 to-purple-600',
    category: 'Dare',
    description: 'Spin the roulette wheel and complete whatever dares it lands on.',
    content: {
      dares: [
        'Kiss your partner slowly for 30 seconds.',
        'Remove 2 items of your partner\'s clothing.',
        'Whisper your biggest fantasy in their ear.',
        'Blindfold your partner and kiss them somewhere new.',
        'Make out with your partner for 45 seconds.',
        'Give your partner a compliment with a kiss.',
        'Write something spicy on your partner with your finger.',
        'Do your best seductive walk for your partner.',
        'Kiss your way from their wrist to their shoulder.',
        'Let your partner choose your outfit for the next round.',
        'Do your best seduction face for 30 seconds.',
        'Whisper your wildest fantasy in your partner\'s ear.',
      ],
    },
  },
  {
    slug: 'hot-questions',
    name: 'Hot Questions',
    tagline: 'Questions that melt clothes',
    type: 'quiz',
    emoji: '🥵',
    gradient: 'from-red-600 to-orange-500',
    category: 'Spicy',
    description: 'Questions so hot they could melt clothes. How well can you handle the heat?',
    content: {
      questions: [
        { q: 'What temperature do you prefer during intimacy?', options: ['Cold', 'Room temp', 'Warm', 'Hot and steamy'], correct: 3 },
        { q: 'How do you feel about shower intimacy?', options: ['Never', 'Sometimes', 'Often', 'Every chance'], correct: 3 },
        { q: 'What is the sexiest thing you have ever worn?', options: ['Nothing special', 'Something nice', 'My best', 'Something just for them'], correct: 3 },
        { q: 'How do you feel about morning intimacy?', options: ['Too early', 'Fine', 'Nice', 'Best time of day'], correct: 3 },
        { q: 'What is your favorite part of your partner\'s body?', options: ['Eyes', 'Smile', 'Hands', 'All of it'], correct: 3 },
        { q: 'Do you prefer planned or spontaneous intimacy?', options: ['Planned', 'Spontaneous', 'Either', 'Both are great'], correct: 3 },
        { q: 'What is your go-to move?', options: ['I have one', 'I improvise', 'Depends on mood', 'Ask my partner'], correct: 3 },
        { q: 'How important is chemistry to you?', options: ['Somewhat', 'Very', 'Essential', 'Everything'], correct: 3 },
        { q: 'What is the biggest turn-on for you?', options: ['Touch', 'Sound', 'Sight', 'All of the above'], correct: 3 },
        { q: 'What is your favorite way to be surprised?', options: ['With flowers', 'With words', 'With actions', 'With all three'], correct: 3 },
        { q: 'What is the first sign you are in the mood?', options: ['My eyes', 'My smile', 'A touch', 'I let go'], correct: 0 },
        { q: 'How do you feel about a midday makeout break?', options: ['Never', 'Sometimes', 'Love it', 'Every chance'], correct: 2 },
        { q: 'What scent turns you on most about me?', options: ['Natural', 'After the shower', 'My perfume', 'You in general'], correct: 3 },
        { q: 'How do you like to start a slow evening?', options: ['A bath', 'A drink', 'Music', 'Kisses'], correct: 3 },
        { q: 'Which of my moves keeps you up at night?', options: ['My hands', 'My voice', 'My eyes', 'My patience'], correct: 1 },
      ],
    },
  },
  {
    slug: 'naughty-couple-truths',
    name: 'Naughty Couple Truths',
    tagline: 'Truths only for the brave',
    type: 'truth',
    emoji: '🫠',
    gradient: 'from-pink-600 to-red-500',
    category: 'Truth',
    description: 'Truths that require real courage. For couples who are truly honest with each other.',
    content: {
      truths: [
        'What is something you have always wanted to ask me but were too afraid?',
        'What is the most embarrassing thing that has happened in the bedroom?',
        'Do you ever compare our intimacy to your past?',
        'What is your biggest insecurity when we are intimate?',
        'What is the most adventurous thing you have ever done?',
        'Do you wish I was more adventurous?',
        'What is something you hide from me about your desires?',
        'Have you ever wanted to slow down when I wanted to go faster?',
        'What is your secret favorite position?',
        'Do you ever get self-conscious during intimacy?',
        'What is the last time you felt completely desired?',
        'What would you want us to try if there were no limits?',
      ],
    },
  },
  {
    slug: 'spicy-quiz-frenzy',
    name: 'Spicy Quiz Frenzy',
    tagline: 'Fastest correct answers win',
    type: 'quiz',
    emoji: '⚡',
    gradient: 'from-yellow-500 to-pink-600',
    category: 'Party',
    description: 'Quick-fire spicy questions. Race against your partner to see who knows more.',
    content: {
      questions: [
        { q: 'What is the most common love language?', options: ['Gifts', 'Words', 'Time', 'Touch'], correct: 2 },
        { q: 'Which candle is the most romantic?', options: ['Lavender', 'Vanilla', 'Sandalwood', 'Cinnamon'], correct: 1 },
        { q: 'What drink goes with a candlelight date?', options: ['Red wine', 'Cherry soda', 'Lemonade', 'Sparkling water'], correct: 0 },
        { q: 'Which flower says "you are beautiful"?', options: ['Roses', 'Lilies', 'Orchids', 'Sunflowers'], correct: 0 },
        { q: 'What music fits a slow dance night?', options: ['Techno', 'Jazz', 'Heavy metal', 'Classical rap'], correct: 1 },
        { q: 'Which spice is known for "warming" effects?', options: ['Cinnamon', 'Chili', 'Mint', 'Lemon'], correct: 0 },
        { q: 'What time is the best for a midnight snack kiss?', options: ['6pm', '9pm', 'Midnight', '2am'], correct: 2 },
        { q: 'Which massage oil is classic?', options: ['Coconut', 'Baby oil', 'Lavender', 'Almond'], correct: 0 },
      ],
    },
  },
  SPICY_DUO_DEF,
];

export default SPICY_GAMES;
