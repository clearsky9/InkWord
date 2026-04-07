/**
 * SRS算法单元测试
 * 测试SuperMemo-2算法实现
 */

const srs = require('../../utils/srs');

describe('SRS算法测试', () => {
  
  describe('calculateNextReview', () => {
    const baseWord = {
      currentInterval: 0,
      easeFactor: 2.5,
      reviewCount: 0,
      masteryLevel: 0
    };
    
    test('again响应应该重置间隔', () => {
      const word = { ...baseWord, currentInterval: 10, easeFactor: 2.5 };
      const result = srs.calculateNextReview(word, 'again');
      
      expect(result.currentInterval).toBe(0);
      expect(result.easeFactor).toBeLessThan(2.5);
      expect(result.masteryLevel).toBe(0);
    });
    
    test('hard响应应该减少间隔', () => {
      const word = { ...baseWord, currentInterval: 10, easeFactor: 2.5 };
      const result = srs.calculateNextReview(word, 'hard');
      
      expect(result.currentInterval).toBeLessThan(10);
      expect(result.easeFactor).toBeLessThan(2.5);
    });
    
    test('good响应应该增加间隔', () => {
      const word = { ...baseWord, currentInterval: 1, easeFactor: 2.5, reviewCount: 2 };
      const result = srs.calculateNextReview(word, 'good');
      
      expect(result.currentInterval).toBeGreaterThan(1);
      expect(result.reviewCount).toBe(3);
    });
    
    test('easy响应应该大幅增加间隔', () => {
      const word = { ...baseWord, currentInterval: 5, easeFactor: 2.5, reviewCount: 3 };
      const result = srs.calculateNextReview(word, 'easy');
      
      expect(result.currentInterval).toBeGreaterThan(5);
      expect(result.easeFactor).toBeGreaterThan(2.5);
      expect(result.masteryLevel).toBeGreaterThan(0);
    });
    
    test('首次学习应该设置间隔为0', () => {
      const word = { ...baseWord, reviewCount: 0 };
      const result = srs.calculateNextReview(word, 'good');
      
      expect(result.currentInterval).toBe(0);
    });
    
    test('第二次复习应该设置间隔为1', () => {
      const word = { ...baseWord, reviewCount: 1 };
      const result = srs.calculateNextReview(word, 'good');
      
      expect(result.currentInterval).toBe(1);
    });
    
    test('第三次复习应该设置间隔为3', () => {
      const word = { ...baseWord, reviewCount: 2 };
      const result = srs.calculateNextReview(word, 'good');
      
      expect(result.currentInterval).toBe(3);
    });
    
    test('间隔不应超过最大值', () => {
      const word = { ...baseWord, currentInterval: 400, easeFactor: 2.5, reviewCount: 10 };
      const result = srs.calculateNextReview(word, 'easy');
      
      expect(result.currentInterval).toBeLessThanOrEqual(365);
    });
    
    test('应该计算下次复习日期', () => {
      const word = { ...baseWord, currentInterval: 1, reviewCount: 2 };
      const result = srs.calculateNextReview(word, 'good');
      
      expect(result.nextReviewDate).toBeDefined();
      const nextDate = new Date(result.nextReviewDate);
      expect(nextDate).toBeInstanceOf(Date);
    });
    
    test('应该更新掌握程度', () => {
      const word = { ...baseWord, masteryLevel: 2 };
      const result = srs.calculateNextReview(word, 'good');
      
      expect(result.masteryLevel).toBeGreaterThanOrEqual(2);
    });
    
    test('掌握程度不应超过5', () => {
      const word = { ...baseWord, masteryLevel: 5 };
      const result = srs.calculateNextReview(word, 'easy');
      
      expect(result.masteryLevel).toBeLessThanOrEqual(5);
    });
    
    test('应该记录上次复习时间', () => {
      const beforeTest = new Date().toISOString();
      const word = { ...baseWord };
      const result = srs.calculateNextReview(word, 'good');
      
      expect(result.lastReviewDate).toBeDefined();
      expect(new Date(result.lastReviewDate)).toBeInstanceOf(Date);
    });
  });
  
  describe('getWordsForReview', () => {
    test('应该返回需要复习的单词', () => {
      const now = new Date();
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      
      const wordbook = [
        { id: 1, nextReviewDate: yesterday.toISOString(), masteryLevel: 1 },
        { id: 2, nextReviewDate: null, learnDate: yesterday.toISOString(), masteryLevel: 1 },
        { id: 3, nextReviewDate: new Date(now.getTime() + 86400000).toISOString(), masteryLevel: 1 },
        { id: 4, isFamiliar: true, nextReviewDate: yesterday.toISOString() }
      ];
      
      const result = srs.getWordsForReview(wordbook);
      
      expect(result).toHaveLength(2);
      expect(result.map(w => w.id)).toContain(1);
      expect(result.map(w => w.id)).toContain(2);
    });
    
    test('应该排除已熟悉的单词', () => {
      const wordbook = [
        { id: 1, isFamiliar: true, nextReviewDate: new Date().toISOString() },
        { id: 2, isFamiliar: false, nextReviewDate: new Date().toISOString() }
      ];
      
      const result = srs.getWordsForReview(wordbook);
      
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(2);
    });
    
    test('应该按复习日期排序', () => {
      const now = new Date();
      const day1 = new Date(now);
      day1.setDate(day1.getDate() - 2);
      const day2 = new Date(now);
      day2.setDate(day2.getDate() - 1);
      
      const wordbook = [
        { id: 1, nextReviewDate: day2.toISOString() },
        { id: 2, nextReviewDate: day1.toISOString() }
      ];
      
      const result = srs.getWordsForReview(wordbook);
      
      expect(result[0].id).toBe(2);
      expect(result[1].id).toBe(1);
    });
  });
  
  describe('getNewWords', () => {
    test('应该返回未学习的单词', () => {
      const wordbook = [
        { id: 1, masteryLevel: 0, isFamiliar: false },
        { id: 2, masteryLevel: 1, isFamiliar: false },
        { id: 3, masteryLevel: 0, isFamiliar: false }
      ];
      
      const result = srs.getNewWords(wordbook, 10);
      
      expect(result).toHaveLength(2);
      expect(result.map(w => w.id)).toContain(1);
      expect(result.map(w => w.id)).toContain(3);
    });
    
    test('应该限制返回数量', () => {
      const wordbook = Array(20).fill(null).map((_, i) => ({
        id: i,
        masteryLevel: 0,
        isFamiliar: false
      }));
      
      const result = srs.getNewWords(wordbook, 10);
      
      expect(result).toHaveLength(10);
    });
    
    test('应该排除已熟悉的单词', () => {
      const wordbook = [
        { id: 1, masteryLevel: 0, isFamiliar: true },
        { id: 2, masteryLevel: 0, isFamiliar: false }
      ];
      
      const result = srs.getNewWords(wordbook, 10);
      
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(2);
    });
  });
  
  describe('getLearningProgress', () => {
    test('应该计算学习进度', () => {
      const today = new Date().toDateString();
      const wordbook = [
        { id: 1, learnDate: new Date().toISOString(), masteryLevel: 1 },
        { id: 2, learnDate: new Date().toISOString(), masteryLevel: 2 },
        { id: 3, nextReviewDate: new Date().toISOString(), masteryLevel: 1 },
        { id: 4, masteryLevel: 4 },
        { id: 5, masteryLevel: 0 }
      ];
      
      const result = srs.getLearningProgress(wordbook, 5);
      
      expect(result.todayLearned).toBe(2);
      expect(result.forReview).toBeGreaterThanOrEqual(1);
      expect(result.mastered).toBe(1);
      expect(result.total).toBe(5);
    });
    
    test('应该计算进度百分比', () => {
      const wordbook = [
        { id: 1, learnDate: new Date().toISOString(), masteryLevel: 1 },
        { id: 2, learnDate: new Date().toISOString(), masteryLevel: 2 }
      ];
      
      const result = srs.getLearningProgress(wordbook, 4);
      
      expect(result.progress).toBe(50);
    });
    
    test('进度不应超过100%', () => {
      const wordbook = Array(10).fill(null).map(() => ({
        learnDate: new Date().toISOString(),
        masteryLevel: 1
      }));
      
      const result = srs.getLearningProgress(wordbook, 5);
      
      expect(result.progress).toBe(100);
    });
    
    test('应该计算掌握率', () => {
      const wordbook = [
        { id: 1, masteryLevel: 4 },
        { id: 2, masteryLevel: 5 },
        { id: 3, masteryLevel: 2 },
        { id: 4, masteryLevel: 0 }
      ];
      
      const result = srs.getLearningProgress(wordbook, 10);
      
      expect(result.masteryRate).toBe(50);
    });
  });
  
  describe('predictReviewLoad', () => {
    test('应该预测未来复习量', () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const wordbook = [
        { id: 1, nextReviewDate: tomorrow.toISOString() },
        { id: 2, nextReviewDate: tomorrow.toISOString() },
        { id: 3, nextReviewDate: new Date(now.getTime() + 2 * 86400000).toISOString() }
      ];
      
      const result = srs.predictReviewLoad(wordbook, 3);
      
      expect(result).toHaveLength(3);
      expect(result[1].count).toBe(2); // 明天有2个单词需要复习
    });
    
    test('应该返回正确的日期格式', () => {
      const wordbook = [];
      const result = srs.predictReviewLoad(wordbook, 7);
      
      expect(result).toHaveLength(7);
      expect(result[0].date).toBeDefined();
      expect(result[0].day).toBeDefined();
      expect(result[0].count).toBeDefined();
    });
  });
  
  describe('getMasteryDistribution', () => {
    test('应该计算掌握程度分布', () => {
      const wordbook = [
        { id: 1, masteryLevel: 0 },
        { id: 2, masteryLevel: 1 },
        { id: 3, masteryLevel: 3 },
        { id: 4, masteryLevel: 4 },
        { id: 5, masteryLevel: 5 }
      ];
      
      const result = srs.getMasteryDistribution(wordbook);
      
      expect(result.notLearned).toBe(1);
      expect(result.learning).toBe(1);
      expect(result.familiar).toBe(1);
      expect(result.mastered).toBe(2);
    });
  });
  
  describe('getStudyRecommendation', () => {
    test('应该推荐复习', () => {
      const now = new Date();
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      
      const wordbook = [
        { id: 1, nextReviewDate: yesterday.toISOString(), masteryLevel: 1 }
      ];
      
      const result = srs.getStudyRecommendation(wordbook, 10);
      
      const reviewRec = result.find(r => r.type === 'review');
      expect(reviewRec).toBeDefined();
      expect(reviewRec.priority).toBe(1);
    });
    
    test('应该推荐学习新单词', () => {
      const wordbook = [
        { id: 1, masteryLevel: 0, isFamiliar: false }
      ];
      
      const result = srs.getStudyRecommendation(wordbook, 5);
      
      const learnRec = result.find(r => r.type === 'learn');
      expect(learnRec).toBeDefined();
    });
    
    test('应该推荐强化薄弱词汇', () => {
      const wordbook = [
        { id: 1, masteryLevel: 2, wrongCount: 5, correctCount: 1 },
        { id: 2, masteryLevel: 2, wrongCount: 3, correctCount: 1 }
      ];
      
      const result = srs.getStudyRecommendation(wordbook, 10);
      
      const weakRec = result.find(r => r.type === 'weak');
      expect(weakRec).toBeDefined();
    });
    
    test('应该按优先级排序', () => {
      const result = srs.getStudyRecommendation([], 10);
      
      for (let i = 1; i < result.length; i++) {
        expect(result[i].priority).toBeGreaterThanOrEqual(result[i-1].priority);
      }
    });
  });
});
