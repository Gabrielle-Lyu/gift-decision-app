import axios from 'axios';

interface GiftQuestionnaire {
  age?: number;
  interests: string;
  budgetMin: number;
  budgetMax: number;
  giftType: string;
  pastGifts?: string;
}

interface GiftSuggestion {
  title: string;
  description: string;
  price: number;
  reasoning: string;
}

export class AIService {
  private apiKey: string;
  private provider: string;

  constructor() {
    this.apiKey = process.env.OPENAI_API_KEY || '';
    this.provider = process.env.AI_PROVIDER || 'openai';
  }

  async generateGiftSuggestions(questionnaire: GiftQuestionnaire): Promise<GiftSuggestion[]> {
    if (!this.apiKey) {
      // Return mock suggestions if no API key
      return this.getMockSuggestions(questionnaire);
    }

    try {
      if (this.provider === 'openai') {
        return await this.generateWithOpenAI(questionnaire);
      } else {
        // Fallback to mock if provider not supported
        return this.getMockSuggestions(questionnaire);
      }
    } catch (error) {
      console.error('AI generation error:', error);
      // Fallback to mock suggestions on error
      return this.getMockSuggestions(questionnaire);
    }
  }

  private async generateWithOpenAI(questionnaire: GiftQuestionnaire): Promise<GiftSuggestion[]> {
    const prompt = this.buildPrompt(questionnaire);

    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are a creative gift recommendation assistant. Provide thoughtful, personalized gift suggestions in JSON format.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 1500,
      },
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const content = response.data.choices[0].message.content;
    
    // Parse JSON from response
    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const suggestions = JSON.parse(jsonMatch[0]);
        return suggestions.slice(0, 7); // Max 7 suggestions
      }
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
    }

    return this.getMockSuggestions(questionnaire);
  }

  private buildPrompt(questionnaire: GiftQuestionnaire): string {
    return `Based on the following information, suggest 7 creative and thoughtful gift ideas.

Friend Info:
- Age: ${questionnaire.age || 'Not specified'}
- Interests: ${questionnaire.interests}
- Budget: $${questionnaire.budgetMin} - $${questionnaire.budgetMax}
- Gift Type Preference: ${questionnaire.giftType}
${questionnaire.pastGifts ? `- Past Gifts (avoid these): ${questionnaire.pastGifts}` : ''}

For each gift idea, provide:
1. Title (short, specific)
2. Description (2-3 sentences)
3. Estimated Price (within budget)
4. Why it's a good fit (1 sentence)

Output as a JSON array with this exact structure:
[
  {
    "title": "Gift Name",
    "description": "Detailed description of the gift",
    "price": 75.00,
    "reasoning": "Why this gift fits based on interests and preferences"
  }
]`;
  }

  private getMockSuggestions(questionnaire: GiftQuestionnaire): GiftSuggestion[] {
    const { budgetMin, budgetMax, interests } = questionnaire;
    const avgBudget = (budgetMin + budgetMax) / 2;

    // Generate contextual mock suggestions
    const suggestions: GiftSuggestion[] = [
      {
        title: 'Personalized Gift Set',
        description: `A curated collection tailored to ${interests}. Includes premium items selected specifically for this person's interests.`,
        price: avgBudget * 0.9,
        reasoning: 'Personalized gifts show thoughtfulness and align with their specific interests.',
      },
      {
        title: 'Experience Gift Card',
        description: 'A flexible gift card for experiences related to their hobbies. Can be used for classes, activities, or events.',
        price: avgBudget * 0.8,
        reasoning: 'Experience gifts create lasting memories and align with their passions.',
      },
      {
        title: 'Premium Hobby Equipment',
        description: `High-quality equipment or tools for ${interests}. Professional-grade item that enhances their hobby enjoyment.`,
        price: avgBudget * 1.1,
        reasoning: 'Quality equipment shows you value their interests and want to support them.',
      },
      {
        title: 'Subscription Service',
        description: 'A 3-6 month subscription to a service related to their interests. Monthly deliveries or access.',
        price: avgBudget * 0.7,
        reasoning: 'Subscriptions provide ongoing value and remind them of your thoughtfulness regularly.',
      },
      {
        title: 'Artisan Craft Item',
        description: 'Handcrafted item from a local artisan. Unique piece that reflects their taste and interests.',
        price: avgBudget * 0.85,
        reasoning: 'Artisan items are unique and show extra effort in finding something special.',
      },
      {
        title: 'Tech Gadget',
        description: 'Latest tech accessory or gadget that complements their lifestyle and interests.',
        price: avgBudget,
        reasoning: 'Tech gifts are practical and show awareness of modern conveniences they\'d enjoy.',
      },
      {
        title: 'Book Collection or Course',
        description: `A curated collection of books or an online course related to ${interests}. Educational and enriching.`,
        price: avgBudget * 0.6,
        reasoning: 'Educational gifts support personal growth in areas they\'re passionate about.',
      },
    ];

    return suggestions;
  }
}

export default new AIService();
