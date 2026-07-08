export namespace GamemodeConfig {
  export const VALUES = {
    nightMode: false,

    tickets: {
      startingAmount: 4000, // Starting tickets for each team at the beginning of the match
      bleedPerPlayerDeploy: 1, // Tickets lost per player deployment. Note: Ticket bleed per capturepoint is set in map-config.ts for each capture point individually
      ticketsLowVoiceOverThreshold: 100, // Threshold for low tickets sound effect to play (when tickets are at or below this value)
    },

    gameTime: {
      preMatchCountdownSeconds: 30, // Countdown time in seconds before match starts
      matchTimeLimitMinutes: 30, // Time limit for the match in minutes
    },

    scoreAwards: {
      kill: 100, // Score granted for an earned kill
      assist: 50, // Score granted for an earned assist
      capturePointCapture: 500, // Score granted for capturing a point
      attackOrderCompleted: 250, // Score granted for completing an attack order
      commanderOutpostCapture: 500, // Score granted for capturing a commander outpost
    },

    commanderCamera: {
      updateRateSeconds: 0.0333, // Logic & UI only. Rate at which the commander camera updates in seconds (logic only). 0.0333 = 30 Hz.
      lockedPitchDegrees: 70, // Locked pitch angle in degrees for the commander camera. 0 = looking straight forward, 90 = looking straight down
      initializationDurationSeconds: 10, // Duration in seconds for the commander camera to initialize and move into normal view
      zoomTransitionDurationSeconds: 0.75, // Duration in seconds for the commander camera to transition between zoom levels
      playerTeleportIntervalIterations: 200, // Number of iterations between player teleports (at same position) to ensure player is always facing straight ahead (200 iterations = 6.66 seconds at 30 Hz update rate)

      zoomHeights: {
        // Heights in meters for each zoom level of the commander camera
        none: 200,
        initializing: 200,
        close: 120,
        normal: 200,
        far: 600,
      },

      moveSpeedByZoomLevel: {
        // Move speed in meters per second for each zoom level of the commander camera
        none: 30,
        initializing: 30,
        close: 20,
        normal: 30,
        far: 80,
      },

      viewRotation: {
        enabled: false, // Whether the commander camera view rotation is enabled or disabled. NOTE: NOT FULLY IMPLEMENTED. NO INTENTION TO DO SO FOR NOW.
        durationSeconds: 0.2, // Duration in seconds for the view rotation. NOTE: NOT FULLY IMPLEMENTED. NO INTENTION TO DO SO FOR NOW.
      },
    },

    commanderOutpost: {
      signalDisruptionDuration: 14, // Duration in seconds: Player interaction for signal disruption
      signalEstablishmentDuration: 14, // Duration in seconds: Player interaction for signal establishment
      signalLostDuration: 12, // Duration in seconds: Signal lost before partial signal is established
    },

    commanderOrder: {
      targetRadiusMeters: 50, // Radius in meters to check if commander is within distance of capture point to award on completion
      completedAttackOrderTicketsAward: 50, // Tickets awarded to the team for completing an attack order
    },

    commanderAbilities: {
      precisionStrike: {
        startupCooldownSeconds: 30, // Time in seconds before ability can be used after commander start
        castTimeSeconds: 1, // Delay in seconds after cast before strike occurs
        cooldownSeconds: 60, // Time in seconds before ability can be used again after use
        maxCharges: 2, // Maximum number of charges
        damageRadius: 20, // Radius in meters for the damage area of the strike
        maxPlayerDamage: 130, // Maximum damage that can be dealt to a player (at the center of the strike)
        maxVehicleDamage: 480, // Maximum damage that can be dealt to a vehicle (at the center of the strike)
        impactSmokeDurationSeconds: 30, // Duration in seconds for the impact smoke FX that follows
      },

      artillery: {
        startupCooldownSeconds: 30, // Time in seconds before ability can be used after commander start
        castTimeSeconds: 1, // Delay in seconds after cast before strikes occur
        cooldownSeconds: 60, // Time in seconds before ability can be used again after use
        maxCharges: 1, // Maximum number of charges
        shellCount: 12, // Number of shells to fire in the artillery strike
        spreadRadius: 18, // Radius in meters for the spread of the artillery shells
        centerBias: 1.8, // Bias factor for the center of the artillery strike (higher = more shells towards the center)
        minDelaySeconds: 0.5, // Minimum delay in seconds between artillery shells
        maxDelaySeconds: 1.5, // Maximum delay in seconds between artillery shells
        damageRadius: 15, // Radius in meters for the damage area of each shell
        maxPlayerDamage: 50, // Maximum damage that can be dealt to a player (at the center of the shell)
        maxVehicleDamage: 20, // Maximum damage that can be dealt to a vehicle (at the center of the shell)
      },

      smokeBarrage: {
        startupCooldownSeconds: 15, // Time in seconds before ability can be used after commander start
        castTimeSeconds: 1, // Delay in seconds after cast before strikes occur
        cooldownSeconds: 30, // Time in seconds before ability can be used again after use
        maxCharges: 2, // Maximum number of charges
      },

      supplyDrop: {
        startupCooldownSeconds: 10, // Time in seconds before ability can be used after commander start
        castTimeSeconds: 1, // Delay in seconds after cast before strikes occur
        cooldownSeconds: 45, // Time in seconds before ability can be used again after use
        maxCharges: 1, // Maximum number of charges
        durationSeconds: 30, // Duration in seconds for the supply drop to remain active
        radius: 5, // Radius in meters for the supply drop area of effect
        healPerTick: 10, // Amount of health restored to players within the supply drop area per tick
      },

      uav: {
        startupCooldownSeconds: 10, // Time in seconds before ability can be used after commander start
        castTimeSeconds: 1, // Delay in seconds after cast before strikes occur
        cooldownSeconds: 60, // Time in seconds before ability can be used again after use
        maxCharges: 1, // Maximum number of charges
        durationSeconds: 15, // Duration in seconds for the UAV to remain active
        radius: 30, // Radius in meters for the UAV's area of effect
        maxSpotDurationSeconds: 2, // Maximum duration in seconds for a player to be spotted by the UAV
        spotUpdateRateSeconds: 4, // Rate in seconds at which the UAV updates its spotting of players
        iconYOffset: 25, // Y offset in meters for the active UAV icon
      },

      infantryScan: {
        startupCooldownSeconds: 30, // Time in seconds before ability can be used after commander start
        castTimeSeconds: 1, // Delay in seconds after cast before strikes occur
        cooldownSeconds: 60, // Time in seconds before ability can be used again after use
        maxCharges: 1, // Maximum number of charges
        spotDurationSeconds: 2, // Duration in seconds of the infantry spotting effect
      },

      vehicleDropTank: {
        startupCooldownSeconds: 180, // Time in seconds before ability can be used after commander start
        castTimeSeconds: 1, // Delay in seconds after cast before strikes occur
        cooldownSeconds: 300, // Time in seconds before ability can be used again after use
        maxCharges: 1, // Maximum number of charges
        rangeIndicatorDurationSeconds: 5, // Duration in seconds for the range indicator to remain visible
        spawnPosYOffset: 10, // Y offset in meters for the vehicle spawn position
      },

      vehicleDropHeavyTransport: {
        startupCooldownSeconds: 30, // Time in seconds before ability can be used after commander start
        castTimeSeconds: 1, // Delay in seconds after cast before strikes occur
        cooldownSeconds: 120, // Time in seconds before ability can be used again after use
        maxCharges: 1, // Maximum number of charges
        rangeIndicatorDurationSeconds: 5, // Duration in seconds for the range indicator to remain visible
        spawnPosYOffset: 10, // Y offset in meters for the vehicle spawn position
      },
    },

    captureAreaProgressUpdateRateSeconds: 1, // Logic & UI only. Higher = more performance, lower = smoother capture area progress bar (1 is best balance; 0.5 is probably lowest acceptable)
    scoreUpdateRateSeconds: 5, // Logic & UI only. Rate at which the score is updated in seconds (logic only)
  };
}
