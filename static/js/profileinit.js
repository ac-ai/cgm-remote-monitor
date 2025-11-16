"use strict";

$(document).ready(function () {
  console.log("Application got ready event");
  window.Nightscout.profileclient();

  // Load Loop/Device Configuration
  loadLoopConfiguration();

  // Setup history toggle
  $("#loop_config_history_toggle").click(function () {
    var historyDiv = $("#loop_config_history");
    var button = $(this);

    if (historyDiv.is(":visible")) {
      historyDiv.slideUp();
      button.text("📊 Show History");
    } else {
      historyDiv.slideDown();
      button.text("📊 Hide History");
      // Load history if not already loaded
      if (!historyDiv.data("loaded")) {
        loadLoopConfigHistory();
        historyDiv.data("loaded", true);
      }
    }
  });
});

// Field mapping configuration
// This makes it easy to add support for new loop variants (Trio, Loop, etc.)
var FIELD_MAPPINGS = {
  // Device Info
  pump: {
    elementId: "loop_config_pump",
    paths: {
      androidaps: "configuration.pump",
    },
  },
  aps: {
    elementId: "loop_config_aps",
    paths: {
      androidaps: "configuration.aps",
    },
  },
  version: {
    elementId: "loop_config_version",
    paths: {
      androidaps: "configuration.version",
    },
  },

  // Safety Settings
  maxBolus: {
    elementId: "loop_config_max_bolus",
    paths: {
      androidaps: "configuration.safetyConfiguration.treatmentssafety_maxbolus",
    },
  },
  maxCarbs: {
    elementId: "loop_config_max_carbs",
    paths: {
      androidaps: "configuration.safetyConfiguration.treatmentssafety_maxcarbs",
    },
  },
  age: {
    elementId: "loop_config_age",
    paths: {
      androidaps: "configuration.safetyConfiguration.age",
    },
  },

  // Sensitivity & Carb Settings
  autosensMin: {
    elementId: "loop_config_autosens_min",
    paths: {
      androidaps: "configuration.sensitivityConfiguration.autosens_min",
    },
  },
  autosensMax: {
    elementId: "loop_config_autosens_max",
    paths: {
      androidaps: "configuration.sensitivityConfiguration.autosens_max",
    },
  },
  carbImpact: {
    elementId: "loop_config_carb_impact",
    paths: {
      androidaps:
        "configuration.sensitivityConfiguration.openaps_smb_min_5m_carbimpact",
    },
  },
  absorptionCutoff: {
    elementId: "loop_config_absorption_cutoff",
    paths: {
      androidaps: "configuration.sensitivityConfiguration.absorption_cutoff",
    },
  },

  // BG Range & Units
  units: {
    elementId: "loop_config_units",
    paths: {
      androidaps: "configuration.overviewConfiguration.units",
    },
    // Also update other unit fields
    extraElements: [
      "loop_config_units2",
      "loop_config_units3",
      "loop_config_units4",
      "loop_config_units5",
    ],
  },
  lowMark: {
    elementId: "loop_config_low_mark",
    paths: {
      androidaps: "configuration.overviewConfiguration.low_mark",
    },
  },
  highMark: {
    elementId: "loop_config_high_mark",
    paths: {
      androidaps: "configuration.overviewConfiguration.high_mark",
    },
  },

  // Temporary Targets
  eatingSoonTarget: {
    elementId: "loop_config_eating_target",
    paths: {
      androidaps: "configuration.overviewConfiguration.eatingsoon_target",
    },
  },
  eatingSoonDuration: {
    elementId: "loop_config_eating_duration",
    paths: {
      androidaps: "configuration.overviewConfiguration.eatingsoon_duration",
    },
  },
  activityTarget: {
    elementId: "loop_config_activity_target",
    paths: {
      androidaps: "configuration.overviewConfiguration.activity_target",
    },
  },
  activityDuration: {
    elementId: "loop_config_activity_duration",
    paths: {
      androidaps: "configuration.overviewConfiguration.activity_duration",
    },
  },
  hypoTarget: {
    elementId: "loop_config_hypo_target",
    paths: {
      androidaps: "configuration.overviewConfiguration.hypo_target",
    },
  },
  hypoDuration: {
    elementId: "loop_config_hypo_duration",
    paths: {
      androidaps: "configuration.overviewConfiguration.hypo_duration",
    },
  },

  // APS Configuration
  dynamicSensitivity: {
    elementId: "loop_config_dynamic_sensitivity",
    paths: {
      androidaps: "configuration.apsConfiguration.use_dynamic_sensitivity",
    },
    transform: function (value) {
      return value ? "Enabled" : "Disabled";
    },
  },
  dynISFAdjust: {
    elementId: "loop_config_dynisf_adjust",
    paths: {
      androidaps: "configuration.apsConfiguration.DynISFAdjust",
    },
  },

  // Other Settings
  smoothing: {
    elementId: "loop_config_smoothing",
    paths: {
      androidaps: "configuration.smoothing",
    },
  },
};

// Helper function to get nested object value by path string
function getNestedValue(obj, path) {
  if (!obj || !path) return null;

  var parts = path.split(".");
  var current = obj;

  for (var i = 0; i < parts.length; i++) {
    if (current[parts[i]] === undefined || current[parts[i]] === null) {
      return null;
    }
    current = current[parts[i]];
  }

  return current;
}

// Detect which app type is uploading data
function detectAppType(devicestatus) {
  // Check for AndroidAPS/FreeAPS X
  if (devicestatus.configuration && devicestatus.configuration.pump) {
    return "androidaps";
  }

  // Future: Add detection for Trio, Loop, etc.
  // if (devicestatus.preferences && devicestatus.preferences.maxIOB) {
  //     return 'trio';
  // }

  return null;
}

// Display configuration using the field mappings
function displayConfig(devicestatus, appType) {
  var notAvail = "Not available";

  // Iterate through all field mappings
  for (var fieldName in FIELD_MAPPINGS) {
    var mapping = FIELD_MAPPINGS[fieldName];
    var path = mapping.paths[appType];

    if (!path) {
      // This app type doesn't have this field
      $("#" + mapping.elementId).text(notAvail);
      continue;
    }

    // Get the value
    var value = getNestedValue(devicestatus, path);

    // Apply transform if defined
    if (value !== null && mapping.transform) {
      value = mapping.transform(value);
    }

    // Set the main element
    $("#" + mapping.elementId).text(value !== null ? value : notAvail);

    // Set extra elements if defined (e.g., multiple unit fields)
    if (mapping.extraElements && value !== null) {
      mapping.extraElements.forEach(function (elemId) {
        $("#" + elemId).text(value);
      });
    }
  }
}

function loadLoopConfiguration() {
  // Fetch recent devicestatus records
  $.ajax({
    url: "/api/v1/devicestatus.json?count=50",
    type: "GET",
    success: function (data) {
      if (data && data.length > 0) {
        // Find the most recent record with configuration we can understand
        var configRecord = null;
        var appType = null;

        for (var i = 0; i < data.length; i++) {
          appType = detectAppType(data[i]);
          if (appType) {
            configRecord = data[i];
            break;
          }
        }

        if (configRecord && appType) {
          console.log("Found configuration from app type:", appType);
          displayConfig(configRecord, appType);
        } else {
          // No compatible configuration found
          $('span[id^="loop_config_"]').text("Not available");
        }
      } else {
        $('span[id^="loop_config_"]').text("No data found");
      }
    },
    error: function () {
      $('span[id^="loop_config_"]').text("Error loading configuration");
    },
  });
}

// Extract all tracked field values from a configuration record
function extractConfigValues(record, appType) {
  var config = {};
  for (var fieldName in FIELD_MAPPINGS) {
    var mapping = FIELD_MAPPINGS[fieldName];
    var path = mapping.paths[appType];
    if (path) {
      var value = getNestedValue(record, path);
      if (value !== null && mapping.transform) {
        value = mapping.transform(value);
      }
      config[fieldName] = value;
    }
  }
  return config;
}

// Compare two configs and return changed fields with old/new values
function detectChanges(oldConfig, newConfig) {
  var changes = {};
  var changeCount = 0;

  for (var fieldName in newConfig) {
    if (oldConfig[fieldName] !== newConfig[fieldName]) {
      changes[fieldName] = {
        from: oldConfig[fieldName],
        to: newConfig[fieldName],
      };
      changeCount++;
    }
  }

  return { changes: changes, count: changeCount };
}

// Convert field name to readable label
function fieldNameToLabel(fieldName) {
  return fieldName.replace(/([A-Z])/g, " $1").replace(/^./, function (str) {
    return str.toUpperCase();
  });
}

// Load and display configuration history (only change events)
function loadLoopConfigHistory() {
  $.ajax({
    url: "/api/v1/devicestatus.json?count=20000",
    type: "GET",
    success: function (data) {
      var historyHtml = "";

      if (data && data.length > 0) {
        // Extract all configs with timestamps
        var configs = [];
        for (var i = 0; i < data.length; i++) {
          var appType = detectAppType(data[i]);
          if (appType) {
            configs.push({
              timestamp: new Date(data[i].created_at),
              config: extractConfigValues(data[i], appType),
              appType: appType,
            });
          }
        }

        if (configs.length === 0) {
          historyHtml = "<p>No configuration history found.</p>";
        } else {
          // Find change events
          var changeEvents = [];
          var currentConfig = configs[0].config;
          var currentTimestamp = configs[0].timestamp;

          // Add current config as first item (for "stable since" display)
          changeEvents.push({
            timestamp: currentTimestamp,
            isCurrent: true,
            changes: null,
          });

          // Compare consecutive configs to find changes
          for (var j = 1; j < configs.length; j++) {
            var result = detectChanges(configs[j].config, currentConfig);

            if (result.count > 0) {
              // Found a change event
              changeEvents.push({
                timestamp: currentTimestamp,
                changes: result.changes,
                changeCount: result.count,
              });

              // Update current config
              currentConfig = configs[j].config;
              currentTimestamp = configs[j].timestamp;
            }
          }

          // Build HTML for change events
          if (changeEvents.length === 1) {
            // Only current config, no changes found
            var currentDate = changeEvents[0].timestamp.toLocaleString();
            historyHtml += "<p><strong>Current Configuration</strong></p>";
            historyHtml += "<p>" + currentDate + "</p>";
            historyHtml +=
              "<p><em>No configuration changes found in recent history (last " +
              configs.length +
              " records).</em></p>";
          } else {
            // Display current config with "stable since"
            var current = changeEvents[0];
            var nextChange = changeEvents[1];
            var stableSince = nextChange.timestamp;
            var now = current.timestamp;
            var daysSince = Math.floor(
              (now - stableSince) / (1000 * 60 * 60 * 24),
            );

            historyHtml += "<p><strong>Current Configuration</strong></p>";
            historyHtml += "<p>" + current.timestamp.toLocaleString() + "</p>";
            historyHtml +=
              "<p><em>Stable for " + daysSince + " day(s)</em></p>";
            historyHtml += "<hr style='margin: 20px 0;'>";

            // Display change events (skip the first one which is current)
            var maxEventsToShow = 15;
            for (
              var k = 1;
              k < changeEvents.length && k <= maxEventsToShow;
              k++
            ) {
              var event = changeEvents[k];
              var eventDate = event.timestamp.toLocaleString();

              historyHtml +=
                '<div style="margin-bottom: 20px; padding-bottom: 15px; border-bottom: 1px solid #ddd;">';
              historyHtml +=
                "<h4>" +
                eventDate +
                " (" +
                event.changeCount +
                " change" +
                (event.changeCount > 1 ? "s" : "") +
                ")</h4>";
              historyHtml += "<ul>";

              // Display each changed field
              for (var fieldName in event.changes) {
                var change = event.changes[fieldName];
                var label = fieldNameToLabel(fieldName);
                var fromVal =
                  change.from !== null && change.from !== undefined
                    ? change.from
                    : "Not set";
                var toVal =
                  change.to !== null && change.to !== undefined
                    ? change.to
                    : "Not set";

                historyHtml +=
                  "<li><strong>" +
                  label +
                  ":</strong> " +
                  fromVal +
                  " → " +
                  toVal +
                  "</li>";
              }

              historyHtml += "</ul>";
              historyHtml += "</div>";
            }

            if (changeEvents.length > maxEventsToShow + 1) {
              historyHtml +=
                "<p><em>Showing " +
                maxEventsToShow +
                " most recent changes. " +
                (changeEvents.length - maxEventsToShow - 1) +
                " older change(s) not displayed.</em></p>";
            }
          }
        }
      } else {
        historyHtml = "<p>No data available.</p>";
      }

      $("#loop_config_history_content").html(historyHtml);
    },
    error: function () {
      $("#loop_config_history_content").html(
        "<p>Error loading configuration history.</p>",
      );
    },
  });
}
