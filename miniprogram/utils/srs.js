const SRS_CONFIG = {
  MASTERY_THRESHOLD: 4,
  MAX_INTERVAL: 365,
  MIN_EF: 1.3,
  MAX_EF: 2.5,
  DEFAULT_EF: 2.5
}

function calculateNextReview(word, performance) {
  const now = new Date()
  const currentInterval = word.currentInterval || 0
  let easeFactor = word.easeFactor || word.ef || SRS_CONFIG.DEFAULT_EF
  const reviewCount = word.reviewCount || 0
  const masteryLevel = word.masteryLevel || word.masterLevel || 0
  
  let newInterval, newMasteryLevel
  let quality = 3
  
  switch (performance) {
    case 'again':
      quality = 1
      newInterval = 1
      easeFactor = Math.max(SRS_CONFIG.MIN_EF, easeFactor - 0.4)
      newMasteryLevel = Math.max(0, masteryLevel - 1)
      break
      
    case 'hard':
      quality = 2
      newInterval = Math.max(1, Math.round(currentInterval * 0.5))
      easeFactor = Math.max(SRS_CONFIG.MIN_EF, easeFactor - 0.2)
      newMasteryLevel = Math.max(0, masteryLevel)
      break
      
    case 'good':
      quality = 4
      if (reviewCount === 0) {
        newInterval = 1
      } else if (reviewCount === 1) {
        newInterval = 6
      } else {
        newInterval = Math.round(currentInterval * easeFactor)
      }
      newMasteryLevel = Math.min(5, masteryLevel + 1)
      break
      
    case 'easy':
      quality = 5
      if (reviewCount === 0) {
        newInterval = 1
      } else if (reviewCount === 1) {
        newInterval = 6
      } else {
        newInterval = Math.round(currentInterval * easeFactor * 1.3)
      }
      easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
      newMasteryLevel = Math.min(5, masteryLevel + 1)
      break
      
    default:
      quality = 3
      newInterval = 1
      newMasteryLevel = masteryLevel
  }
  
  easeFactor = Math.max(SRS_CONFIG.MIN_EF, Math.min(SRS_CONFIG.MAX_EF, easeFactor))
  newInterval = Math.min(newInterval, SRS_CONFIG.MAX_INTERVAL)
  
  const nextReviewDate = new Date(now)
  nextReviewDate.setDate(nextReviewDate.getDate() + newInterval)
  
  return {
    nextReviewDate: nextReviewDate.toISOString(),
    nextReviewTime: nextReviewDate.toISOString(),
    currentInterval: newInterval,
    easeFactor: easeFactor,
    ef: easeFactor,
    masteryLevel: newMasteryLevel,
    masterLevel: newMasteryLevel,
    reviewCount: reviewCount + 1,
    lastReviewDate: now.toISOString()
  }
}

function getWordsForReview(wordbook) {
  const now = new Date()
  
  return wordbook.filter(word => {
    if (word.isFamiliar) return false
    const mastery = word.masteryLevel || word.masterLevel || 0
    if (mastery === 0) return false
    if (!word.nextReviewDate) {
      return true
    }
    return new Date(word.nextReviewDate) <= now
  }).sort((a, b) => {
    const dateA = a.nextReviewDate ? new Date(a.nextReviewDate) : new Date(a.learnDate || 0)
    const dateB = b.nextReviewDate ? new Date(b.nextReviewDate) : new Date(b.learnDate || 0)
    return dateA - dateB
  })
}

function getNewWords(wordbook, limit = 20) {
  const today = new Date().toDateString()
  
  return wordbook
    .filter(word => {
      if (word.isFamiliar) return false
      return (word.masteryLevel || 0) === 0
    })
    .slice(0, limit)
}

function getTodayLearned(wordbook) {
  const today = new Date().toDateString()
  
  return wordbook.filter(word => {
    if (!word.learnDate) return false
    return new Date(word.learnDate).toDateString() === today
  })
}

function getLearningProgress(wordbook, dailyGoal) {
  const todayLearned = getTodayLearned(wordbook).length
  const forReview = getWordsForReview(wordbook).length
  const mastered = wordbook.filter(w => (w.masteryLevel || 0) >= SRS_CONFIG.MASTERY_THRESHOLD).length
  
  return {
    todayLearned,
    forReview,
    mastered,
    total: wordbook.length,
    progress: Math.min(100, Math.round((todayLearned / dailyGoal) * 100)),
    masteryRate: wordbook.length > 0 ? Math.round((mastered / wordbook.length) * 100) : 0
  }
}

function predictReviewLoad(wordbook, days = 7) {
  const predictions = []
  const now = new Date()
  
  for (let i = 0; i < days; i++) {
    const targetDate = new Date(now)
    targetDate.setDate(targetDate.getDate() + i)
    
    const count = wordbook.filter(word => {
      if (!word.nextReviewDate) return false
      const reviewDate = new Date(word.nextReviewDate)
      return reviewDate.toDateString() === targetDate.toDateString()
    }).length
    
    predictions.push({
      date: targetDate.toDateString(),
      day: ['日', '一', '二', '三', '四', '五', '六'][targetDate.getDay()],
      count
    })
  }
  
  return predictions
}

function getMasteryDistribution(wordbook) {
  const distribution = {
    notLearned: 0,
    learning: 0,
    familiar: 0,
    mastered: 0
  }
  
  wordbook.forEach(word => {
    const level = word.masteryLevel || 0
    if (level === 0) distribution.notLearned++
    else if (level < 2) distribution.learning++
    else if (level < 4) distribution.familiar++
    else distribution.mastered++
  })
  
  return distribution
}

function getWeakWords(wordbook, limit = 10) {
  return wordbook
    .filter(w => {
      const level = w.masteryLevel || 0
      return level > 0 && level < 4
    })
    .map(w => ({
      ...w,
      weakScore: calculateWeakScore(w)
    }))
    .sort((a, b) => a.weakScore - b.weakScore)
    .slice(0, limit)
}

function calculateWeakScore(word) {
  const masteryLevel = word.masteryLevel || 0
  const reviewCount = word.reviewCount || 0
  const correctCount = word.correctCount || 0
  const wrongCount = word.wrongCount || 0
  
  const accuracy = reviewCount > 0 ? correctCount / reviewCount : 0
  const wrongRatio = reviewCount > 0 ? wrongCount / reviewCount : 0
  
  return masteryLevel * 10 + accuracy * 30 - wrongRatio * 40
}

function getStudyRecommendation(wordbook, dailyGoal) {
  const progress = getLearningProgress(wordbook, dailyGoal)
  const recommendations = []
  
  if (progress.forReview > 0) {
    recommendations.push({
      type: 'review',
      priority: 1,
      icon: '🔄',
      title: '复习待复习单词',
      desc: `有${progress.forReview}个单词需要复习`,
      action: 'review'
    })
  }
  
  if (progress.todayLearned < dailyGoal) {
    recommendations.push({
      type: 'learn',
      priority: 2,
      icon: '📚',
      title: '学习新单词',
      desc: `今日还需学习${dailyGoal - progress.todayLearned}个单词`,
      action: 'learn'
    })
  }
  
  const weakWords = getWeakWords(wordbook, 5)
  if (weakWords.length > 0) {
    recommendations.push({
      type: 'weak',
      priority: 3,
      icon: '💪',
      title: '强化薄弱词汇',
      desc: `${weakWords.length}个单词需要加强`,
      action: 'weak'
    })
  }
  
  if (progress.masteryRate < 30) {
    recommendations.push({
      type: 'mastery',
      priority: 4,
      icon: '🎯',
      title: '提高掌握率',
      desc: '多复习已学单词，巩固记忆',
      action: 'review'
    })
  }
  
  return recommendations.sort((a, b) => a.priority - b.priority)
}

module.exports = {
  SRS_CONFIG,
  calculateNextReview,
  getWordsForReview,
  getNewWords,
  getTodayLearned,
  getLearningProgress,
  predictReviewLoad,
  getMasteryDistribution,
  getWeakWords,
  getStudyRecommendation
}
