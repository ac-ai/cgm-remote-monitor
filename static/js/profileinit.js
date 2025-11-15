'use strict';

$(document).ready(function() {
	console.log('Application got ready event');
	window.Nightscout.profileclient();

	// Load Loop/Device Configuration
	loadLoopConfiguration();
});

function loadLoopConfiguration() {
	// Fetch recent devicestatus records and find one with configuration
	$.ajax({
		url: '/api/v1/devicestatus.json?count=50',
		type: 'GET',
		success: function(data) {
			if (data && data.length > 0) {
				// Find the most recent record that has configuration.pump
				var configRecord = null;
				for (var i = 0; i < data.length; i++) {
					if (data[i].configuration && data[i].configuration.pump) {
						configRecord = data[i];
						break;
					}
				}

				if (configRecord) {
					var config = configRecord.configuration;
					var notAvail = 'Not available';

					// Device Info
					$('#loop_config_pump').text(config.pump || notAvail);
					$('#loop_config_aps').text(config.aps || notAvail);
					$('#loop_config_version').text(config.version || notAvail);

					// Safety Settings
					var safety = config.safetyConfiguration || {};
					$('#loop_config_max_bolus').text(safety.treatmentssafety_maxbolus || notAvail);
					$('#loop_config_max_carbs').text(safety.treatmentssafety_maxcarbs || notAvail);
					$('#loop_config_age').text(safety.age || notAvail);

					// Sensitivity & Carb Settings
					var sensitivity = config.sensitivityConfiguration || {};
					$('#loop_config_autosens_min').text(sensitivity.autosens_min || notAvail);
					$('#loop_config_autosens_max').text(sensitivity.autosens_max || notAvail);
					$('#loop_config_carb_impact').text(sensitivity.openaps_smb_min_5m_carbimpact || notAvail);
					$('#loop_config_absorption_cutoff').text(sensitivity.absorption_cutoff || notAvail);

					// BG Range & Units
					var overview = config.overviewConfiguration || {};
					var units = overview.units || 'mg/dl';
					$('#loop_config_units').text(units);
					$('#loop_config_units2').text(units);
					$('#loop_config_units3').text(units);
					$('#loop_config_units4').text(units);
					$('#loop_config_units5').text(units);
					$('#loop_config_low_mark').text(overview.low_mark || notAvail);
					$('#loop_config_high_mark').text(overview.high_mark || notAvail);

					// Temporary Targets
					$('#loop_config_eating_target').text(overview.eatingsoon_target || notAvail);
					$('#loop_config_eating_duration').text(overview.eatingsoon_duration || notAvail);
					$('#loop_config_activity_target').text(overview.activity_target || notAvail);
					$('#loop_config_activity_duration').text(overview.activity_duration || notAvail);
					$('#loop_config_hypo_target').text(overview.hypo_target || notAvail);
					$('#loop_config_hypo_duration').text(overview.hypo_duration || notAvail);

					// APS Configuration
					var aps = config.apsConfiguration || {};
					$('#loop_config_dynamic_sensitivity').text(aps.use_dynamic_sensitivity ? 'Enabled' : 'Disabled');
					$('#loop_config_dynisf_adjust').text(aps.DynISFAdjust || notAvail);

					// Other Settings
					$('#loop_config_smoothing').text(config.smoothing || notAvail);

				} else {
					// Set all to Not available if no config found
					$('span[id^="loop_config_"]').text('Not available');
				}
			} else {
				$('#loop_config_pump').text('No data found');
			}
		},
		error: function() {
			$('#loop_config_pump').text('Error loading configuration');
		}
	});
}
