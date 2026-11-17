'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Send, Heart, X, Sparkles, Minimize2, Maximize2, MessageCircle } from 'lucide-react';

interface Message {
  role: 'user' | 'bot';
  content: string;
  timestamp: Date;
}

const relationshipTips: Record<string, { message: string; options?: string[] }> = {
  default: {
    message: "Hi there! I'm LoveBot, your AI relationship companion. 💕 I'm here to help with any relationship questions, conflicts, or ideas. (I'm an AI — my tips are general guidance, not professional advice.) What's on your mind?",
    options: ['Having a conflict', 'Need date ideas', 'Feeling distant', 'Just chatting', 'Long distance']
  },
  'Having a conflict': {
    message: "Conflicts are normal in any relationship! Here's what helps:\n\n1. Take a deep breath before responding\n2. Use \"I feel\" statements, not \"You always\" accusations\n3. Listen without interrupting\n4. Focus on the issue, not the person\n5. Take a 10-minute break if things get heated\n\nWould you like me to help mediate a specific situation?",
    options: ['Yes, help me mediate', 'Rebuilding after a fight', 'Saying sorry', 'Back to main']
  },
  'Need date ideas': {
    message: "Here are some amazing date ideas! 💖\n\n🍳 Cook a new recipe together\n🏕️ Indoor picnic under blanket fort\n🎬 Recreate your first date\n🎨 Couples painting night\n🚴 Bike ride to a beautiful spot\n🧩 Play games together\n\nWhich type sounds fun?",
    options: ['Romantic ideas', 'Fun & playful', 'At-home dates', 'Surprise ideas', 'Back to main']
  },
  'Feeling distant': {
    message: "Feeling distant is common. Here's what can help:\n\n1. Schedule quality time — even 20 min of undivided attention helps\n2. Share something vulnerable today\n3. Physical touch (hugs, hand-holding) releases oxytocin\n4. Ask genuine questions about their day\n5. Write them a heartfelt note\n\nWhat's been causing the distance?",
    options: ['Busy schedules', 'Less communication', 'Feeling taken for granted', 'Digital detox', 'Back to main']
  },
  'Communication help': {
    message: "Great communication is the #1 key to happy relationships! 💬\n\nTry these:\n\n• Daily check-in: How are you really doing?\n• No phones during important talks\n• \"I appreciate when you...\" — positives matter!\n• Ask open-ended questions\n• Validate feelings before problem-solving\n\nWhat aspect would you like to work on?",
    options: ['Active listening', 'Expressing feelings', 'Conflict resolution', 'Taking the initiative', 'Back to main']
  },
  'Just chatting': {
    message: "I love that! 😊 Tell me anything — your relationship journey, a sweet moment, or even vent about a rough day. I'm here to listen and help!",
    options: ['Share a sweet moment', 'Need encouragement', 'Feeling grateful', 'Fun question', 'Back to main']
  },
  'Yes, help me mediate': {
    message: "I can help guide the conversation! First, can you briefly describe what happened? Keep it to 1-2 sentences.",
    options: ['They got upset', 'I made a mistake', 'We disagreed about something', 'It was a misunderstanding', 'Back to main']
  },
  'They got upset': {
    message: "When someone is upset, try:\n\n1. Acknowledge their feelings first: \"I see you're upset\"\n2. Don't defend immediately — just listen\n3. Ask: \"What do you need right now?\"\n4. Offer a genuine apology for the impact\n5. Discuss solutions together\n\nWould you like help crafting an apology message?",
    options: ['Yes, help me apologize', 'Saying sorry', 'How to de-escalate', 'Back to main']
  },
  'I made a mistake': {
    message: "Owning mistakes shows strength! 💪 A great apology:\n\n1. \"I'm sorry for [specific action]\"\n2. \"I understand it made you feel [emotion]\"\n3. \"I will [specific change]\"\n4. Ask: \"Is there anything else you need?\"\n\nRemember — the apology is for THEM, not to make yourself feel better.",
    options: ['Need more apology tips', 'How to make amends', 'Back to main']
  },
  'We disagreed about something': {
    message: "Disagreements are healthy! The trick is disagreeing WELL:\n\n1. State your view without attacking\n2. Ask questions to understand theirs\n3. Find common ground\n4. Look for a win-win solution\n5. If stuck, agree to revisit later\n\nWhat were you disagreeing about?",
    options: ['Values / beliefs', 'Plans / schedule', 'Money', 'Family', 'Back to main']
  },
  'It was a misunderstanding': {
    message: "Misunderstandings happen to the best of us! Here's how to clear it up:\n\n1. Calmly state what you meant\n2. Ask what they understood\n3. Share both perspectives\n4. Agree on clearer communication next time\n5. Laugh about it — don't let it linger\n\nWant me to suggest a playful way to clear the air?",
    options: ['Playful ways to resolve', 'Serious discussion tips', 'Back to main']
  },
  'How to apologize': {
    message: "A great apology has 4 parts:\n\n1. **Own it** — \"I'm sorry for [specific thing]\"\n2. **Validate** — \"I understand it hurt you\"\n3. **Commit** — \"I will [specific action]\"\n4. **Ask** — \"What do you need from me?\"\n\nA sincere apology can heal almost any wound. 💕",
    options: ['Back to main']
  },
  'How to de-escalate': {
    message: "De-escalation techniques:\n\n1. Lower your voice, speak slowly\n2. Say \"I want to understand\"\n3. Take 5 deep breaths together\n4. Physical touch (if welcome) — a hand on shoulder\n5. Change the room or environment\n\nThe goal: both people feel safe before continuing.",
    options: ['Back to main']
  },
  'Romantic ideas': {
    message: "Romantic date ideas: ✨\n\n🌅 Sunrise/sunset walk on the beach\n🍷 Wine tasting at home\n💌 Write love letters to each other\n⭐ Stargazing with blankets\n🌹 Surprise flower delivery\n🎵 Dance to your favorite song\n\nWant more specific ideas?",
    options: ['At-home romance', 'Adventure dates', 'Back to main']
  },
  'Fun & playful': {
    message: "Fun date ideas! 🎉\n\n🎮 Video game tournament\n🎳 Bowling or arcade\n🧸 Build a pillow fort\n📸 Photo scavenger hunt\n🎭 Role-play dinner theater\n🍕 Pizza making contest\n\nWhat sounds most fun?",
    options: ['At-home fun', 'Outdoor adventures', 'Back to main']
  },
  'At-home dates': {
    message: "Cozy at-home dates: 🏠\n\n🎬 Movie marathon with homemade popcorn\n🍳 Cook a fancy dinner together\n🧘 Couples yoga\n📚 Read poetry to each other\n🎵 Create a playlist together\n💆 Take turns giving massages",
    options: ['Budget ideas', 'Back to main']
  },
  'Budget ideas': {
    message: "Free & low-cost date ideas: 💰\n\n🌳 Park picnic with homemade food\n🚶 Explore a new neighborhood\n🎨 Art in the park\n🏖️ Beach day (no cost!)\n📚 Library date + coffee\n🏞️ Hike a local trail\n\nLove doesn't need money! 💕",
    options: ['Back to main']
  },
  'Busy schedules': {
    message: "Busy schedules are tough but manageable:\n\n1. Schedule \"us time\" like a meeting — honor it\n2. 10-minute morning coffee together\n3. Send voice notes throughout the day\n4. Cook together even if it's quick\n5. End each day with 5 minutes of genuine connection\n\nQuality > quantity when it comes to time together!",
    options: ['Back to main']
  },
  'Less communication': {
    message: "Let's rebuild that connection:\n\n1. Start small — one genuine check-in per day\n2. Share one highlight and one challenge each day\n3. No phones during meals\n4. Ask deeper questions beyond \"how was your day?\"\n5. Schedule weekly \"deep talk\" sessions\n\nCommunication is like a muscle — the more you use it, the stronger it gets! 💪",
    options: ['Back to main']
  },
  'Feeling taken for granted': {
    message: "That feeling is valid. Here's what helps:\n\n1. Share your feelings using \"I\" statements\n2. Point out specific things you appreciate\n3. Ask for small, daily gestures of appreciation\n4. Create appreciation rituals\n5. Lead by example — show gratitude\n\nYou deserve to feel valued! 💕",
    options: ['How to express needs', 'Building appreciation habits', 'Back to main']
  },
  'Other reason': {
    message: "I hear you. Every relationship has its unique challenges. The key is:\n\n1. Open, honest conversation\n2. Both people wanting to make it work\n3. Patience and understanding\n4. Sometimes, professional help is great too\n\nWant to talk more about what's going on?",
    options: ['Talk to me', 'Need professional help info', 'Back to main']
  },
  'Active listening': {
    message: "Active listening skills:\n\n1. Give full attention (put phone away)\n2. Make eye contact\n3. Don't formulate response while they talk\n4. Reflect back: \"So what you're saying is...\"\n5. Ask clarifying questions\n6. Validate feelings before solving\n\nThis alone can transform any conversation! 💬",
    options: ['Back to main']
  },
  'Expressing feelings': {
    message: "Expressing feelings well:\n\n1. Use \"I feel...\" not \"You make me feel...\"\n2. Be specific about the situation\n3. Say what you NEED, not what they did wrong\n4. Be vulnerable — strength in relationships\n5. Timing matters — don't bring up heavy things at 11PM\n\nPractice makes perfect! 💕",
    options: ['Back to main']
  },
  'Conflict resolution': {
    message: "Healthy conflict resolution:\n\n1. Same team mindset\n2. Take breaks if emotions run high\n3. Focus on the problem, not blame\n4. Seek to understand before being understood\n5. Compromise — not win/lose\n\nA resolved conflict makes you STRONGER together! 💪",
    options: ['Back to main']
  },
  'Daily habits': {
    message: "Daily relationship habits:\n\n☀️ Morning hug (6 seconds releases oxytocin)\n💬 Check-in message during the day\n🙏 Gratitude before bed\n🤗 Physical touch whenever possible\n💬 One genuine compliment daily\n\nSmall daily actions = big long-term results!",
    options: ['Back to main']
  },
  'Share a sweet moment': {
    message: "That's what relationships are all about! 💖\n\nCherish those moments and keep creating new ones. What made that moment special? Was it something they did, or just being together?\n\nEvery small moment of connection adds up to a beautiful love story! 📖",
    options: ['Back to main']
  },
  'Need encouragement': {
    message: "You've got this! 🌟\n\nRelationships aren't always easy, but the fact that you care enough to work on it says so much about your love.\n\nRemember:\n• Every challenge is an opportunity to grow together\n• Love is a verb — it's shown in actions\n• You're not alone in this journey\n\nYou and your partner can do hard things! 💪",
    options: ['Back to main']
  },
  'Feeling grateful': {
    message: "That's beautiful! 💕 Gratitude transforms relationships.\n\nHere's a quick exercise: Tell me ONE thing about your partner you're grateful for right now.\n\n(Go ahead, I'm listening!)\n\nPro tip: Share this with them — gratitude expressed aloud is 10x more powerful!",
    options: ['Back to main']
  },
  'Fun question': {
    message: "Let's play! Here's a fun couple question:\n\n🤔 If you could teleport anywhere in the world right now with your partner, where would you go and why?\n\nDiscuss this together — it reveals dreams, preferences, and you might discover something new about each other! ✈️",
    options: ['Another question', 'Back to main']
  },
  'Another question': {
    message: "Here's another one! 🎲\n\n💬 What's a small thing your partner does that always makes you smile?\n\nThis is a great reminder of the little things that matter most in love! 💖",
    options: ['One more question', 'Back to main']
  },
  'One more question': {
    message: "Last one! 💫\n\n📅 If you could relive any memory together, which one would it be?\n\nDiscussing this can bring back amazing feelings and inspire new memories to create! 📸",
    options: ['Back to main']
  },
  'Playful ways to resolve': {
    message: "Playful conflict resolution: 🎮\n\n1. Rock-paper-scissors decides (loser apologizes first!)\n2. Cook-off challenge — best dish wins\n3. Dance battle — laughter heals everything\n4. Make a funny face contest\n5. Write a silly love song about the situation\n\nHumor is the best medicine! 😄",
    options: ['Back to main']
  },
  'Serious discussion tips': {
    message: "For serious discussions:\n\n1. Set a time: \"Can we talk at 8pm?\"\n2. Pick a neutral space\n3. No distractions (phones off)\n4. Take turns speaking\n5. No interrupting\n6. Focus on the future: \"How do we fix this?\"\n\nYou've got this! 💪",
    options: ['Back to main']
  },
  'At-home romance': {
    message: "At-home romantic ideas: 🏠✨\n\n🛁 Candlelit bubble bath\n🍷 Wine + cheese tasting night\n💆 Take turns giving massages\n🎵 Slow dance in the living room\n📝 Write love letters to each other\n🌙 Stargaze through a window\n\nPerfect for cozy nights in!",
    options: ['Back to main']
  },
  'Adventure dates': {
    message: "Adventure date ideas: 🗺️\n\n🏔️ Go on a hike\n🚴 Bike to a new place\n🏖️ Beach/park day\n🎢 Visit an amusement park\n🏕️ Camping trip\n🚗 Random road trip\n\nAdventures create the best memories!",
    options: ['Back to main']
  },
  'Need professional help info': {
    message: "Seeking professional help is a sign of strength, not weakness. 💙\n\nConsider couples therapy if:\n• You keep having the same arguments\n• Trust has been broken\n• Communication consistently breaks down\n• You feel stuck and don't know how to move forward\n\nA therapist provides a neutral space and proven tools. Many couples report therapy saved their relationship!",
    options: ['Back to main']
  },
  'How to express needs': {
    message: "Expressing needs effectively:\n\n1. Be specific: \"I need quality time\" not \"You're never here\"\n2. Explain WHY it matters to you\n3. Ask, don't demand\n4. Be open to their needs too\n5. Thank them when they try\n\nYour needs matter. Speaking them kindly is the key. 💕",
    options: ['Back to main']
  },
  'Building appreciation habits': {
    message: "Building appreciation habits:\n\n🌅 Morning: Share one thing you appreciate about them\n💬 Text: Send a grateful message during the day\n🙏 Evening: Say one thing they did that you loved\n📝 Weekly: Write a short appreciation note\n🎁 Surprise: Small gestures of appreciation\n\nGratitude rewires the brain to see the good!",
    options: ['Back to main']
  },
  'Talk to me': {
    message: "I'm all ears! 💕 Tell me whatever is on your mind — there's no judgment here. Sometimes just putting feelings into words helps clarify everything.",
    options: ['Back to main']
  },
  'Talk to me more': {
    message: "I'm here for you! 💕 Take your time — whenever you're ready to share, I'll listen.",
    options: ['Back to main']
  },
  'Yes, help me apologize': {
    message: "Here's a template you can adapt:\n\n\"Hey, I wanted to talk about what happened. I'm sorry for [specific thing]. I understand it made you feel [emotion], and that's not okay. I care about you and I want to make this right. [What you'll do differently]. Can we talk about how to move forward?\" 💕",
    options: ['Back to main']
  },
  'How to make amends': {
    message: "Making amends:\n\n1. Follow through on promises\n2. Be patient — healing takes time\n3. Give them space if needed\n4. Show through actions, not just words\n5. Ask regularly: \"Is there anything else?\"\n\nConsistency rebuilds trust. One day at a time! 💪",
    options: ['Back to main']
  },
  'Values / beliefs': {
    message: "Value disagreements can be tricky. Try:\n\n1. Understand WHY each value matters to them\n2. Find the underlying need (security, freedom, family)\n3. Compromise on HOW, not WHAT\n4. Respect differences — you don't have to agree on everything\n5. Focus on shared values first\n\nLove means respecting differences! 💕",
    options: ['Back to main']
  },
  'Plans / schedule': {
    message: "Schedule disagreements? Try this:\n\n1. List everyone's priorities\n2. Find overlapping times\n3. Rotate who gets their way\n4. Build in \"free time\" buffers\n5. Use a shared calendar app\n\nPlanning together can even be fun! 📅",
    options: ['Back to main']
  },
  'Money': {
    message: "Money talks! Here's how to handle it:\n\n1. Have regular money conversations\n2. Agree on shared vs individual expenses\n3. Create a budget together\n4. Be transparent about spending\n5. Discuss financial goals as a team\n6. Remember: it's about values, not just numbers\n\nFinancial transparency = trust! 💰💕",
    options: ['Back to main']
  },
  'Family': {
    message: "Family dynamics can be complex:\n\n1. Discuss boundaries together\n2. Present a united front\n3. Share concerns, don't criticize their family\n4. Create traditions that are just yours\n5. Balance time with both families\n\nYou're building YOUR family now — together! 👨‍👩‍👦",
    options: ['Back to main']
  },
  'Long distance': {
    message: "Long distance is hard but totally doable! 💕 Here's how to keep it strong:\n\n1. Set a regular \"us time\" call — same day, same time\n2. Share small moments all day (voice notes, pics, not just big stuff)\n3. Agree on a next in-person date and count down to it\n4. Do things together over video — cook, watch, play\n5. Trust > constant checking. Agree on what reassurance looks like\n\nWhat's been the hardest part for you?",
    options: ['Building trust apart', 'Keeping the spark alive', 'Trust & jealousy', 'Back to main']
  },
  'Building trust apart': {
    message: "Trust is the bridge across the distance. 🌉\n\n1. Be predictable — call at the times you say you will\n2. Share your schedule casually so there are no big surprises\n3. Never play games or send the silent treatment\n4. Assume good intent when they're quiet (often they're just busy)\n5. Reassure each other out loud, not just with emojis\n\nSteady reassurance beats grand gestures. 💕",
    options: ['Back to main']
  },
  'Trust & jealousy': {
    message: "Trust takes time to build, but it's the foundation of everything. 🏰\n\n1. Name what actually feels insecure — often it's an old wound\n2. Ask directly: \"How can I reassure you?\" instead of guessing\n3. Set agreed, healthy check-in habits that feel safe, not controlling\n4. Avoid monitoring or password-checking — it erodes trust\n5. Practice catching that jealousy and asking for support instead of accusing\n\nIf it keeps spiraling, couples support can really help. 💙",
    options: ['Building trust apart', 'Saying sorry', 'Back to main']
  },
  'Rebuilding after a fight': {
    message: "Repair after a fight is what makes a relationship stronger. 🛠️\n\n1. Let both of you cool down before you talk\n2. Start with curiosity: \"Help me understand how that felt for you\"\n3. Take responsibility for your part, not just theirs\n4. Say one specific thing you'll do differently\n5. Ask \"How do we make sure this doesn't happen again?\"\n\nThe goal isn't to win — it's to reconnect. 💕",
    options: ['How to apologize', 'Saying sorry', 'Back to main']
  },
  'Love languages': {
    message: "Love languages are how you FEEL loved (not just what you give). 💗\n\n• Words of affirmation: praise, encouragement, \"I love you\"\n• Quality time: real, undistracted togetherness\n• Acts of service: doing the thing they've been asking for\n• Receiving gifts: thoughtful, not expensive\n• Physical touch: hugs, hands, closeness\n\nFigure out YOURS and theirs — mismatches are why people feel unloved even when they're trying! 💕",
    options: ['Keeping the spark alive', 'Back to main']
  },
  'Digital detox': {
    message: "Screens quietly steal relationship time. Here's a gentle reset. 📵\n\n1. Agree on phone-free windows — mealtimes are a great start\n2. Put devices face-down, not just on silent\n3. Replace one scroll with a real check-in: \"How's your day?\"\n4. Try a tech-free date or a no-phones zone in the bedroom\n5. Notice what you keep putting off by scrolling instead of talking\n\nSmall boundaries, big reconnection. 💬",
    options: ['Daily micro-connection', 'Back to main']
  },
  'Work-life balance': {
    message: "Busy lives don't have to kill the romance. ⚖️\n\n1. Protect a tiny non-negotiable — even 15 minutes of \"us\"\n2. Separate work-brain from partner-brain when you're home\n3. Say what you NEED, not just \"I'm so stressed\"\n4. Batch the boring stuff so it stops leaking into date time\n5. Ask for help before you hit 100% — connection dies in overdrive\n\nBurnout affects everyone. Being kind to your capacity is love too. 💪",
    options: ['Partner stress', 'Back to main']
  },
  'Partner stress': {
    message: "Supporting a partner under stress or low mood takes patience. 🌧️\n\n1. Lead with listening, not fixing — \"What do you need, space or help?\"\n2. Don't take their grumpiness as a personal attack on you\n3. Offer concrete comfort: \"I'll make dinner, you rest\"\n4. Keep small, gentle rituals alive even when they're tired\n5. Watch for weeks of withdrawal, low mood, or hopelessness\n\nIf it's persistent or heavy, a therapist or doctor is a loving move — for them AND you. 💙 (I'm an AI, not a professional.)",
    options: ['Need professional help info', 'Back to main']
  },
  'Family & holidays': {
    message: "Holidays with both families can be a whole other ballgame. 🎄\n\n1. Plan it as a team — split or alternate if it's tense\n2. Agree on boundaries BEFORE the gathering, not in the middle\n3. Stay in your partner's corner; never attack their family\n4. Give each other an \"exit phrase\" for when things get hot\n5. Build one new just-yours tradition to anchor the day\n\nThe goal is a united, happy front. 💕",
    options: ['Family', 'Back to main']
  },
  'Financial dreams': {
    message: "Money dreams are where \"us\" really begins. 💰🌱\n\n1. Name your shared goal out loud — a home, travel, kids, freedom\n2. Separate shared vs. solo spending so nobody feels controlled\n3. Keep one shared account + your own \"no-questions\" space\n4. Talk monthly, no judgment, just numbers + feelings\n5. Celebrate progress, not just the finish line\n\nDreaming about money together is a romantic act. 💕",
    options: ['Money', 'Planning the future', 'Back to main']
  },
  'Keeping the spark alive': {
    message: "After years, the spark needs fuel — it's normal to feel routine. ✨\n\n1. Do something new together (novelty rewires the brain to \"new\")\n2. Keep small daily moments: a real hug, a text that means it\n3. Flirt out loud. Don't stop just because it's comfortable\n4. Give space to be apart — desire loves a little distance\n5. Re-date each other monthly, like the very early days\n\nComfort isn't boring. It's just the canvas for new magic. 💖",
    options: ['Surprise ideas', 'Love languages', 'Back to main']
  },
  'Taking the initiative': {
    message: "When one partner does all the starting, resentment builds quietly. 🔄\n\n1. Say it plainly: \"I want you to reach for me sometimes too\"\n2. Don't hint and hope — name the specific need\n3. Appreciate every time they DO initiate (reinforce the behavior)\n4. Give them an easy path: \"Can you plan our next date?\"\n5. Work on your own energy, too — the initiative goes both ways\n\nBalanced effort is what keeps a relationship feel safe. 💕",
    options: ['Communication help', 'Back to main']
  },
  'Intimacy & affection': {
    message: "Physical closeness is its own love language. 🫂\n\n1. Touch without the pressure of it leading somewhere\n2. Ask what feels good and let them feel safe saying so\n3. Reconnect after conflict with calm, welcoming touch\n4. Keep small daily contact — hands, hugs, a hand on the back\n5. Check in openly when rhythms drift; it's a normal part of loving\n\nConsistent warmth matters more than occasional fireworks. 💕",
    options: ['Love languages', 'Back to main']
  },
  'Saying sorry': {
    message: "An apology that lands heals. One that doesn't, reopens the wound. 💌\n\n1. Own the specific act — no \"I'm sorry you felt that way\"\n2. Name the impact: \"I can see that hurt you\"\n3. No \"but\" at the end. The but erases the sorry\n4. Say what you'll actually change next time\n5. Give them room — they don't have to forgive on your schedule\n\nA real apology is about them, not your relief. 💕",
    options: ['How to apologize', 'Back to main']
  },
  'Milestones': {
    message: "Milestones are your relationship's checkpoints — never let them pass quietly. 🎂\n\n1. Mark your own days even without the pressure of \"shoulds\"\n2. Make a small ritual: a card, a favorite meal, a playlist of the year\n3. Write down what you're grateful for this chapter\n4. Talk about what you learned, not just what went well\n5. Look forward together — \"can't wait for what's next\"\n\nCelebrating means you actually saw each other's year. 💖",
    options: ['Surprise ideas', 'Back to main']
  },
  'Feeling unappreciated': {
    message: "When effort goes unnoticed, love feels one-sided. That's real and fixable. 💔→💕\n\n1. Name it gently: \"I don't show up when I don't feel seen\"\n2. Point to specific moments you DO value, so they have a map\n3. Ask for the small daily gestures you actually need\n4. Start showing appreciation yourself — it invites them to\n5. Create one gratitude ritual you both repeat\n\nYou deserve to feel valued. Saying so kindly is the key. 💕",
    options: ['Building appreciation habits', 'Love languages', 'Back to main']
  },
  'Hobbies': {
    message: "Great partners cheer each other's corners of the world. 🎨⚽\n\n1. Show curiosity in their thing — even if you don't \"get\" it\n2. Attend, watch, or join just once to understand the joy\n3. Make room for their time without feeling replaced\n4. Share YOUR passion the same way — invite, don't demand\n5. Celebrate their wins as if they were shared wins\n\nA healthy love gives each person a place to shine. 💪",
    options: ['Back to main']
  },
  'Planning the future': {
    message: "The big \"what next\" talks are where two people truly align. 🧭\n\n1. Talk values before logistics — kids, career, where to live\n2. Go slow and honest; these are not yes-or-no sprints\n3. Let each dream out loud, including the \"I don't know yet\" ones\n4. Agree that you'll decide together, even when it's scary\n5. Revisit the plan as you grow — futures shift and that's fine\n\nPlanning together is a promise that you're still in it. 💕",
    options: ['Financial dreams', 'Family & holidays', 'Back to main']
  },
  'Surprise ideas': {
    message: "The best surprises feel \"you really know me.\" 🎁\n\n1. Build a list of small things they mention in passing, then do one\n2. Recreate an early-date moment from your first months together\n3. Plan something that's effort, not expense — planning is the gift\n4. Leave a note that tells them WHY you planned it\n5. Surprise a boring day with a real, unplanned \"come with me\"\n\nEffort is what makes it land. 💖",
    options: ['Keeping the spark alive', 'Back to main']
  },
  'Daily micro-connection': {
    message: "Big love lives in small daily moments. 🌅🌙\n\n• One real, distracted-free check-in per day\n• A 6-second hug (long enough to release the connection hormones)\n• A note about one specific thing you liked about them\n• End the day with \"what was the best part of yours?\"\n• A goodbye ritual — kiss, text, or call\n\nMicro-connections compound into the bond. 💕",
    options: ['Back to main']
  },
  'Back to main': {
    message: "Here's the main menu! 💕 Pick a topic, or just start typing — I've got relationship tips, date ideas, and heart-to-heart chats ready.",
    options: ['Having a conflict', 'Need date ideas', 'Feeling distant', 'Just chatting', 'Long distance']
  },
  'Need more apology tips': {
    message: "Apology level 2: what to avoid and how to land it. 📩\n\nAvoid:\n• \"I'm sorry IF I hurt you\" (the \"if\" takes it back)\n• \"You're too sensitive\" (blames them for their feelings)\n• Apologizing then listing their faults right after\n\nDo:\n• Pick a calm moment, eye contact, no audience\n• Be specific about what you did\n• Ask how to do better, then actually do it\n\nWords heal when they're specific and true. 💕",
    options: ['Saying sorry', 'How to make amends', 'Back to main']
  },
  'At-home fun': {
    message: "Home is the best playground! 🏠🎲\n\n🎲 Board game or puzzle championship (loser does the dishes!)\n🎶 \"Guess the song\" karaoke showdown\n🍿 Blindfold taste-test challenge\n🧦 Sock-dart or pillow match (fair play only!)\n📷 10-minute photo scavenger hunt\n\nCheap, cozy, and full of laughs!",
    options: ['Fun & playful', 'Back to main']
  },
  'Outdoor adventures': {
    message: "Get out and play! 🌳🌞\n\n🥾 Hike to a viewpoint you've never tried\n🚲 Bike along a river or lake\n🪁 Fly a kite at the park\n🏃 Run a slow 5K, then split a smoothie\n🌌 After dark: light a lantern and stargaze\n\nNature + a partner = memories that last. ✨",
    options: ['Adventure dates', 'Back to main']
  },
};

const keywordMap: Record<string, string> = {
  'saying sorry|say sorry|how (do |should )?i (say|make|word) (the )?apolog|apology (that|so it)|land the apology|apolog (well|right)|better apology|sincere': 'Saying sorry',
  'back to main|main menu|back to start|start over': 'Back to main',
  'long.?distance|different (city|country|state)|another (city|country)|abroad|miles apart|thousand miles|miles|distance|flight|airplane|living apart|separated|time zone|timezone|far away|away from (you|them|him|her)': 'Long distance',
  'building trust': 'Building trust apart',
  'jealou|insecure|insecurity|trust|check (my|your) phone|password': 'Trust & jealousy',
  'after (a|the) fight|rebuild|made up|reconnect|reconnect (after|from)|post-fight|fight again|fought again': 'Rebuilding after a fight',
  'love language|feel (un)?loved|acts of service|affirmat': 'Love languages',
  'phone|scroll|distract|screen|doomscroll|digital|unplugged|unplug': 'Digital detox',
  'work-life|work life|workplace|workload|work (hours|from home)|job|career|busy|burn.?out|balance|shifts|overtime': 'Work-life balance',
  'partner stress|partner (is |seems )?(stressed|tired|exhausted|burned out|down|depressed)|he.s (stressed|burned|tired|exhausted)|she.s (stressed|burned|tired|exhausted)|depress|anxious|anxiety|sleep|tired|exhaust': 'Partner stress',
  'financial dream|dream(s)? about|saving for|save for|buying (a )?(house|home|car)|money (goal|goals)|big (money )?goal': 'Financial dreams',
  'family (&|and|for) (the )?holidays|holiday|christmas|thanksgiving|new year|family (time|visit)|visit (family|home)|mother.?in.?law|father.?in.?law': 'Family & holidays',
  'spark|romance(?!tic)|boring|routine|stale|cliche|cliché|same old': 'Keeping the spark alive',
  'initiat|always i|i always|first move|make the first|one sided effort': 'Taking the initiative',
  'intimate|intimacy|physical|affection|hug|touch|cuddl': 'Intimacy & affection',
  'milestone|anniversar|celebrat|birthday|special day': 'Milestones',
  'professional help|therap|counsel': 'Need professional help info',
  'unappreciated|undervalued|effort (is )?unnoticed|not seen|unseen|no one notices|nobody notices|don.t feel (seen|valued)|i do everything': 'Feeling unappreciated',
  'hobb(y|ies)|passion|interesting (new|something|things)|new (hobby|interest)': 'Hobbies',
  'future|kids|marriage|getting married|plan for|planning|long term': 'Planning the future',
  'surprise|do something special|special (something|moment)': 'Surprise ideas',
  'daily|micro|ritual|small (moments|gestures)|everyday connection': 'Daily micro-connection',
  'fight|argument|angry|mad|upset|yelling|crying|disagree|conflict': 'Having a conflict',
  'date|dinner|romantic|surprise|movie|candle|wine': 'Need date ideas',
  'distant|cold|ignoring|drifting|apart|ignores|doesn.t talk': 'Feeling distant',
  'talk|communicat|listen|speak|silent|quiet': 'Communication help',
  'hello|hi|hey|start|begin|help|what can you do': 'Just chatting',
  'love|grateful|thankful|happy|blessed|appreciate': 'Feeling grateful',
  'game|play|fun|question|quiz': 'Fun question',
  'motivation|encouragement|sad|tough|hard|struggling': 'Need encouragement',
  'apolog|sorry|mistake|wrong|my bad|forgive': 'How to apologize',
  'de-escalat|calm|peace|cool down|breath': 'How to de-escalate',
  'values|belief|religion|politics|opinion': 'Values / beliefs',
  'schedule|time|calendar|when': 'Plans / schedule',
  'money|budget|spend|save|financial|expensive': 'Money',
  'family|parents|in-laws|mom|dad|relatives': 'Family',
};

const loveWisdom: string[] = [
  "The best relationships are built on the small things you both do, day after day. 🌱",
  "Love isn't just how it feels when it's easy — it's what you do when it's hard. 💪",
  "Two people, one team. Win together, and every problem gets smaller. 🏆",
  "Kind words are never too small; they're the seeds of a strong bond. 🌻",
  "Distance can't break a love that's built on trust. 🌉",
  "The sweetest words are the ones that come from everyday life, not grand gestures. 💌",
  "A healthy relationship gives each person room to grow. 🎈",
  "Gratitude, said out loud, is the best medicine for any love. 💕",
  "You don't have to be perfect — you just have to be there, honestly. 🤍",
  "Romance is a verb: it's made of tiny choices, made on purpose. ✨",
];

const pickWisdom = (text: string): string => {
  const s = text.toLowerCase();
  let hash = s.length;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) % 997;
  return loveWisdom[hash % loveWisdom.length];
};

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [options, setOptions] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen && !isInitialized) {
      const defaultMsg = relationshipTips.default;
      setMessages([{ role: 'bot', content: defaultMsg.message, timestamp: new Date() }]);
      setOptions(defaultMsg.options || []);
      setIsInitialized(true);
    }
  }, [isOpen, isInitialized]);

  const getBotResponse = (userMessage: string): { message: string; options?: string[] } => {
    const lower = userMessage.toLowerCase();

    // Check keyword map
    for (const [pattern, topic] of Object.entries(keywordMap)) {
      const regex = new RegExp(pattern, 'i');
      if (regex.test(lower)) {
        const response = relationshipTips[topic];
        if (response) return response;
      }
    }

    // Check direct match with options
    for (const [key, response] of Object.entries(relationshipTips)) {
      if (lower.includes(key.toLowerCase()) || key.toLowerCase().includes(lower)) {
        return response;
      }
    }

    // Contextual responses
    if (lower.match(/how are you|how do you feel|are you ok/)) {
      return { message: "I'm doing great, thanks for asking! I'm here to help YOU with your relationship. What's going on with you and your partner? 💕", options: ['Need date ideas', 'Having a conflict', 'Communication help', 'Back to main'] };
    }
    if (lower.match(/thank|thanks|thx/)) {
      return { message: "You're so welcome! 😊 That's what I'm here for. Remember, the best relationships are built one small moment at a time. Come back anytime! 💕", options: ['Back to main'] };
    }
    if (lower.match(/bye|goodbye|see you|later/)) {
      return { message: "Goodbye for now! 💕 Remember, every day is a chance to show your love. Come back anytime you need advice or just want to chat! Take care! ✨", options: ['Back to main'] };
    }
    if (lower.match(/love you|i love|romantic|sweet/)) {
      return { message: "Aww, that's beautiful! 💖 Love is the most powerful force in the world. Keep nurturing that connection — small daily acts of love create the strongest bonds. Want some ideas to keep the romance alive? 😊", options: ['Need date ideas', 'Romantic ideas', 'Back to main'] };
    }
    if (lower.length < 5) {
      return { message: "I'd love to understand more! Could you tell me a bit more about what's on your mind? I'm here to help with any relationship topic. 💕", options: ['Having a conflict', 'Need date ideas', 'Feeling distant', 'Communication help', 'Just chatting'] };
    }
    if (lower.match(/relationship|partner|boyfriend|girlfriend|husband|wife|spouse|couple/)) {
      return { message: "Relationships are such a beautiful journey! 💕 Whether it's about communication, conflict, dates, or anything else — I'm here to help. Could you tell me more about what's going on?", options: ['Having a conflict', 'Need date ideas', 'Feeling distant', 'Communication help', 'Just chatting'] };
    }

    return {
      message: `That's an interesting thought! 💭 While I may not have a specific answer for that, here's something to hold onto: "${pickWisdom(userMessage)}"\n\nAnd whenever you're ready, I can help with:\n\n• Conflict resolution strategies\n• Creative date ideas\n• Communication techniques\n• Relationship tips & habits\n\nWhat would you like to explore?`,
      options: ['Having a conflict', 'Need date ideas', 'Communication help', 'Just chatting', 'Back to main']
    };
  };

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;

    const userMsg: Message = { role: 'user', content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsTyping(true);

    // Simulate typing delay
    await new Promise(r => setTimeout(r, 800 + Math.random() * 1200));

    const response = getBotResponse(text);
    const botMsg: Message = { role: 'bot', content: response.message, timestamp: new Date() };
    setMessages(prev => [...prev, botMsg]);
    setOptions(response.options || []);
    setIsTyping(false);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 w-16 h-16 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-all hover:shadow-pink-500/40"
      >
        <Heart className="w-7 h-7 text-white" />
      </button>
    );
  }

  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsMinimized(false)}
          className="w-64 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl p-4 border border-pink-200 hover:shadow-pink-500/20 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-purple-500 rounded-full flex items-center justify-center">
              <Heart className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold text-gray-800">LoveBot <span className="text-[9px] font-bold uppercase tracking-wider bg-pink-100 text-pink-600 rounded-full px-1.5 py-0.5">AI</span></p>
              <p className="text-xs text-gray-500">Click to continue chatting 💕</p>
            </div>
            <Sparkles className="w-4 h-4 text-pink-400 ml-auto" />
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 w-[380px] h-[520px] bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl border border-pink-200 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-pink-500 to-purple-500 px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-white font-semibold text-sm flex items-center gap-1.5">
              LoveBot 💕
              <span className="text-[9px] font-bold uppercase tracking-wider bg-white/20 text-white rounded-full px-2 py-0.5">AI Assistant</span>
            </p>
            <p className="text-pink-100 text-xs">Relationship Companion · AI-generated, not professional advice</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setIsMinimized(true)} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-all">
            <Minimize2 className="w-4 h-4" />
          </button>
          <button onClick={() => setIsOpen(false)} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
              msg.role === 'user'
                ? 'bg-gradient-to-r from-pink-500 to-purple-500 text-white rounded-br-md'
                : 'bg-gray-100 text-gray-800 rounded-bl-md'
            }`}>
              <p className="text-sm whitespace-pre-line leading-relaxed">{msg.content}</p>
              <p className={`text-[10px] mt-1 ${msg.role === 'user' ? 'text-pink-100' : 'text-gray-400'}`}>
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1">
                {[0, 1, 2].map(i => (
                  <div key={i} className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Options */}
      {options.length > 0 && (
        <div className="px-4 pb-2">
          <div className="flex flex-wrap gap-1.5">
            {options.slice(0, 5).map(option => (
              <button
                key={option}
                onClick={() => sendMessage(option)}
                className="px-3 py-1.5 bg-pink-50 text-pink-600 text-xs font-medium rounded-full hover:bg-pink-100 transition-all border border-pink-200"
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-4 border-t border-pink-100">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={e => setInputValue(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 px-4 py-2.5 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
          />
          <button type="submit" disabled={!inputValue.trim()}
            className="p-2.5 bg-gradient-to-r from-pink-500 to-purple-500 text-white rounded-xl hover:shadow-lg transition-all disabled:opacity-50">
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
