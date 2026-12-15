class ProgressService {
  constructor(tokenOrProvider, tokenProvider = null) {
    if (typeof tokenOrProvider === 'function') {
      this.tokenProvider = tokenOrProvider;
      this.token = null;
    } else {
      this.token = tokenOrProvider;
      this.tokenProvider = tokenProvider;
    }
    this.baseURL = '/api/auth/progress';
    this._inFlightAllPromise = null;
    this._cachedAllResponse = null;
    this._cachedAllAt = 0;
  }

  invalidateCache() {
    this._cachedAllResponse = null;
    this._cachedAllAt = 0;
  }

  async getValidToken() {
    if (this.tokenProvider) {
      try {
        const fresh = await this.tokenProvider();
        if (fresh) {
          this.token = fresh;
          return fresh;
        }
      } catch (e) {
        console.warn('Failed to retrieve fresh token from provider:', e);
      }
    }
    return this.token;
  }

  // Save progress for a specific algorithm
  async saveProgress(progressData) {
    try {
      const activeToken = await this.getValidToken();
      const response = await fetch(this.baseURL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${activeToken}`
        },
        body: JSON.stringify(progressData)
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Failed to save progress');
      }

      this.invalidateCache();
      return await response.json();
    } catch (error) {
      console.error('Error saving progress:', error);
      throw error;
    }
  }

  // Fetch progress for a specific algorithm or all progress (with in-flight dedupe + 5s TTL for unfiltered reads)
  async fetchProgress(algorithmType = null, algorithmName = null, { forceRefresh = false } = {}) {
    const isUnfiltered = !algorithmType && !algorithmName;
    if (isUnfiltered && !forceRefresh) {
      if (this._cachedAllResponse && Date.now() - this._cachedAllAt < 5000) {
        return this._cachedAllResponse;
      }
      if (this._inFlightAllPromise) {
        return this._inFlightAllPromise;
      }
    }

    const executeFetch = async () => {
      try {
        const activeToken = await this.getValidToken();
        let url = this.baseURL;
        const params = new URLSearchParams();

        if (algorithmType) params.append('algorithmType', algorithmType);
        if (algorithmName) params.append('algorithmName', algorithmName);

        if (params.toString()) {
          url += `?${params.toString()}`;
        }

        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${activeToken}`
          }
        });

        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.message || 'Failed to fetch progress');
        }

        const data = await response.json();
        if (isUnfiltered) {
          this._cachedAllResponse = data;
          this._cachedAllAt = Date.now();
        }
        return data;
      } catch (error) {
        console.error('Error fetching progress:', error);
        throw error;
      } finally {
        if (isUnfiltered) {
          this._inFlightAllPromise = null;
        }
      }
    };

    if (isUnfiltered) {
      this._inFlightAllPromise = executeFetch();
      return this._inFlightAllPromise;
    }

    return executeFetch();
  }

  // Get progress summary for dashboard
  async getProgressSummary() {
    try {
      const allProgress = await this.fetchProgress();
      const list = allProgress.progress || [];
      const summary = {
        totalAlgorithms: list.length,
        completed: list.filter(p => p.completionStatus === 'completed').length,
        inProgress: list.filter(p => p.completionStatus === 'in_progress').length,
        mastered: list.filter(p => p.completionStatus === 'mastered').length,
        totalTimeSpent: list.reduce((sum, p) => sum + (p.timeSpent || 0), 0)
      };

      return summary;
    } catch (error) {
      console.error('Error getting progress summary:', error);
      throw error;
    }
  }

  // Update completion status
  async updateCompletionStatus(algorithmType, algorithmName, status) {
    try {
      const currentProgress = await this.fetchProgress(algorithmType, algorithmName);
      let progressData = {};

      if (currentProgress.progress && currentProgress.progress.length > 0) {
        progressData = currentProgress.progress[0];
      }

      progressData.completionStatus = status;
      progressData.algorithmType = algorithmType;
      progressData.algorithmName = algorithmName;

      return await this.saveProgress(progressData);
    } catch (error) {
      console.error('Error updating completion status:', error);
      throw error;
    }
  }
}

export default ProgressService;
