// Lightweight telemetry collector attached to headless Game instances.

export class TelemetryCollector {
  constructor() {
    this.damageDealtEff = Object.create(null);
    this.damageDealtRaw = Object.create(null);
    this.killsBySource = Object.create(null);
    this.killsByEnemy = Object.create(null);
    this.spawnsByEnemy = Object.create(null);
    this.spawnedHpTotal = 0;

    this.castleDmgByEnemy = Object.create(null);
    this.castleDmgByCondition = Object.create(null);
    this.castleDmgTotal = 0;

    this.wallHealedBySource = Object.create(null);
    this.defenderDmgByUnit = Object.create(null);
    this.defenderDeathsByUnit = Object.create(null);
    this.defenderDeathsByEnemy = Object.create(null);

    this.goldEarnedBySource = Object.create(null);
    this.goldSpentByItem = Object.create(null);
    this.purchaseCountByItem = Object.create(null);
    this.totalPurchases = 0;

    this.tierSnapshots = [];
    this.recentCastleHits = []; // rolling window for final-15s autopsy

    this.firstBelow75Time = null;
    this.firstBelow50Time = null;
    this.firstBelow25Time = null;
    this.minHpPctThisTier = 1.0;
    this.wallDmgThisTier = 0;
    this.goldEarnedThisTier = 0;
    this.purchasesThisTier = 0;
    this.currentElapsed = 0;
    this.currentTier = 1;
    this.currentCondition = 'calm';
  }

  bindGame(game) {
    this.game = game;
  }

  tickSample(game) {
    this.currentElapsed = game.elapsed;
    this.currentTier = game.tier;
    this.currentCondition = game.condition?.id || 'calm';
    const hpPct = game.castleMaxHp > 0 ? game.castleHp / game.castleMaxHp : 0;
    if (hpPct < this.minHpPctThisTier) this.minHpPctThisTier = hpPct;
    if (hpPct < 0.75 && this.firstBelow75Time === null) this.firstBelow75Time = game.elapsed;
    if (hpPct < 0.50 && this.firstBelow50Time === null) this.firstBelow50Time = game.elapsed;
    if (hpPct < 0.25 && this.firstBelow25Time === null) this.firstBelow25Time = game.elapsed;
  }

  onTierAdvance(newTier, conditionId) {
    const g = this.game;
    this.tierSnapshots.push({
      tier: newTier - 1,
      elapsed: +(g?.elapsed || 0).toFixed(1),
      condition: this.currentCondition,
      hpPctEnd: g && g.castleMaxHp > 0 ? +(g.castleHp / g.castleMaxHp).toFixed(3) : 0,
      minHpPct: +this.minHpPctThisTier.toFixed(3),
      wallDmg: Math.round(this.wallDmgThisTier),
      goldEarned: Math.round(this.goldEarnedThisTier),
      goldBanked: Math.round(g?.gold || 0),
      purchases: this.purchasesThisTier,
      livingEnemies: g ? g.getLivingEnemyCount() : 0,
      livingArchers: g ? g.getLivingArchersCount() : 0,
      livingPikemen: g ? g.getLivingPikemenCount() : 0,
      livingChampions: g ? g.getLivingChampionsCount() : 0,
    });
    this.minHpPctThisTier = g && g.castleMaxHp > 0 ? g.castleHp / g.castleMaxHp : 1.0;
    this.wallDmgThisTier = 0;
    this.goldEarnedThisTier = 0;
    this.purchasesThisTier = 0;
    this.currentTier = newTier;
    this.currentCondition = conditionId;
  }

  onEnemySpawned(enemy) {
    this.spawnsByEnemy[enemy.type] = (this.spawnsByEnemy[enemy.type] || 0) + 1;
    this.spawnedHpTotal += enemy.maxHp + (enemy.shieldHp || 0);
  }

  onDamageDealt(source, effective, raw, _enemy, killed, _isHeadshot) {
    this.damageDealtEff[source] = (this.damageDealtEff[source] || 0) + effective;
    this.damageDealtRaw[source] = (this.damageDealtRaw[source] || 0) + raw;
    if (killed) {
      this.killsBySource[source] = (this.killsBySource[source] || 0) + 1;
    }
  }

  onEnemyKilled(enemy, _isHeadshot, _customTag, _goldGain) {
    this.killsByEnemy[enemy.type] = (this.killsByEnemy[enemy.type] || 0) + 1;
  }

  onCastleDamaged(amount, attackerType, conditionId) {
    this.castleDmgTotal += amount;
    this.wallDmgThisTier += amount;
    this.castleDmgByEnemy[attackerType] = (this.castleDmgByEnemy[attackerType] || 0) + amount;
    this.castleDmgByCondition[conditionId] = (this.castleDmgByCondition[conditionId] || 0) + amount;

    const t = this.game ? this.game.elapsed : this.currentElapsed;
    this.recentCastleHits.push({ t, amount, attackerType, conditionId });
    const cutoff = t - 15;
    while (this.recentCastleHits.length > 0 && this.recentCastleHits[0].t < cutoff) {
      this.recentCastleHits.shift();
    }
  }

  onWallHealed(source, amount) {
    if (amount <= 0) return;
    this.wallHealedBySource[source] = (this.wallHealedBySource[source] || 0) + amount;
  }

  onDefenderDamaged(unitKind, amount, attackerType, died) {
    this.defenderDmgByUnit[unitKind] = (this.defenderDmgByUnit[unitKind] || 0) + amount;
    if (died) {
      this.defenderDeathsByUnit[unitKind] = (this.defenderDeathsByUnit[unitKind] || 0) + 1;
      this.defenderDeathsByEnemy[attackerType] = (this.defenderDeathsByEnemy[attackerType] || 0) + 1;
    }
  }

  onGoldEarned(source, amount) {
    this.goldEarnedBySource[source] = (this.goldEarnedBySource[source] || 0) + amount;
    this.goldEarnedThisTier += amount;
  }

  onGoldSpent(kind, id, cost, _newLevel) {
    const key = kind === 'hire' ? `hire:${id}` : id;
    this.goldSpentByItem[key] = (this.goldSpentByItem[key] || 0) + cost;
    this.purchaseCountByItem[key] = (this.purchaseCountByItem[key] || 0) + 1;
    this.totalPurchases++;
    this.purchasesThisTier++;
  }

  summarize(game, terminatedBy) {
    const final15DmgByEnemy = Object.create(null);
    const cutoff = game.elapsed - 15;
    for (const h of this.recentCastleHits) {
      if (h.t >= cutoff) {
        final15DmgByEnemy[h.attackerType] = (final15DmgByEnemy[h.attackerType] || 0) + h.amount;
      }
    }
    const lastHit = this.recentCastleHits.length > 0 ? this.recentCastleHits[this.recentCastleHits.length - 1] : null;
    const totalGoldEarned = Object.values(this.goldEarnedBySource).reduce((a, b) => a + b, 0);
    const totalGoldSpent = Object.values(this.goldSpentByItem).reduce((a, b) => a + b, 0);

    return {
      terminatedBy,
      difficulty: game.difficulty,
      tier: game.tier,
      continuousTier: +game.getContinuousTier().toFixed(2),
      elapsed: +game.elapsed.toFixed(1),
      score: game.score,
      kills: game.kills,
      headshots: game.headshots,
      flings: game.flings,
      arrowsFired: game.arrowsFired,
      arrowsHit: game.arrowsHit,
      accuracy: game.arrowsFired > 0 ? +(game.arrowsHit / game.arrowsFired).toFixed(3) : 0,
      endGold: Math.round(game.gold),
      endHpPct: game.castleMaxHp > 0 ? +(game.castleHp / game.castleMaxHp).toFixed(3) : 0,
      endCondition: game.condition?.id || 'calm',
      finalUpgrades: { ...game.upgrades },
      livingArchers: game.getLivingArchersCount(),
      livingPikemen: game.getLivingPikemenCount(),
      livingChampions: game.getLivingChampionsCount(),
      totalGoldEarned: Math.round(totalGoldEarned),
      totalGoldSpent: Math.round(totalGoldSpent),
      totalPurchases: this.totalPurchases,
      timeToCollapse75: this.firstBelow75Time != null ? +(game.elapsed - this.firstBelow75Time).toFixed(1) : 0,
      timeToCollapse50: this.firstBelow50Time != null ? +(game.elapsed - this.firstBelow50Time).toFixed(1) : 0,
      firstBelow75Tier: this.firstBelow75Time != null ? 1 + Math.floor(this.firstBelow75Time / 25) : null,
      lethalAttacker: lastHit ? lastHit.attackerType : null,
      final15DmgByEnemy,
      damageDealtEff: this.damageDealtEff,
      killsBySource: this.killsBySource,
      killsByEnemy: this.killsByEnemy,
      spawnsByEnemy: this.spawnsByEnemy,
      castleDmgByEnemy: this.castleDmgByEnemy,
      castleDmgByCondition: this.castleDmgByCondition,
      castleDmgTotal: Math.round(this.castleDmgTotal),
      wallHealedBySource: this.wallHealedBySource,
      defenderDeathsByUnit: this.defenderDeathsByUnit,
      defenderDeathsByEnemy: this.defenderDeathsByEnemy,
      goldEarnedBySource: this.goldEarnedBySource,
      goldSpentByItem: this.goldSpentByItem,
      purchaseCountByItem: this.purchaseCountByItem,
      tierSnapshots: this.tierSnapshots,
    };
  }
}
