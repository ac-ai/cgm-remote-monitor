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

// Load and display configuration history
function loadLoopConfigHistory() {
  $.ajax({
    url: "/api/v1/devicestatus.json?count=100",
    type: "GET",
    success: function (data) {
      var historyHtml = "";

      if (data && data.length > 0) {
        // Filter for records with configuration
        var configRecords = [];
        for (var i = 0; i < data.length; i++) {
          var appType = detectAppType(data[i]);
          if (appType) {
            configRecords.push({
              record: data[i],
              appType: appType,
            });
          }
          // Limit to 10 snapshots
          if (configRecords.length >= 10) {
            break;
          }
        }

        if (configRecords.length === 0) {
          historyHtml = "<p>No configuration history found.</p>";
        } else {
          configRecords.forEach(function (item, index) {
            var record = item.record;
            var appType = item.appType;
            var timestamp = new Date(record.created_at);
            var formattedDate = timestamp.toLocaleString();

            historyHtml +=
              '<div style="margin-bottom: 20px; padding-bottom: 15px; border-bottom: 1px solid #ddd;">';
            historyHtml += "<h4>" + formattedDate + "</h4>";
            historyHtml += "<dl>";

            // Display key fields using our mapping
            var fieldsToShow = [
              "pump",
              "aps",
              "version",
              "maxBolus",
              "maxCarbs",
              "age",
              "autosensMin",
              "autosensMax",
              "carbImpact",
              "lowMark",
              "highMark",
            ];

            fieldsToShow.forEach(function (fieldName) {
              var mapping = FIELD_MAPPINGS[fieldName];
              if (mapping && mapping.paths[appType]) {
                var path = mapping.paths[appType];
                var value = getNestedValue(record, path);

                if (value !== null) {
                  // Apply transform if defined
                  if (mapping.transform) {
                    value = mapping.transform(value);
                  }

                  // Create a readable label from fieldName
                  var label = fieldName
                    .replace(/([A-Z])/g, " $1")
                    .replace(/^./, function (str) {
                      return str.toUpperCase();
                    });

                  historyHtml +=
                    "<dt><b>" + label + ":</b></dt><dd>" + value + "</dd>";
                }
              }
            });

            historyHtml += "</dl>";
            historyHtml += "</div>";
          });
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
