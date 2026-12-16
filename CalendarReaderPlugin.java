package com.pradeep.stayincontrol;

import android.Manifest;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "CalendarReader",
    permissions = {
        @Permission(alias = "calendar", strings = { Manifest.permission.READ_CALENDAR })
    }
)
public class CalendarReaderPlugin extends Plugin {

    @PluginMethod
    public void listEvents(PluginCall call) {
        if (getPermissionState("calendar") != PermissionState.GRANTED) {
            requestPermissionForAlias("calendar", call, "calendarPermissionCallback");
            return;
        }
        queryEvents(call);
    }

    @PermissionCallback
    private void calendarPermissionCallback(PluginCall call) {
        if (getPermissionState("calendar") == PermissionState.GRANTED) {
            queryEvents(call);
        } else {
            call.reject("Calendar read permission was not granted.");
        }
    }

    private void queryEvents(PluginCall call) {
        Cursor cursor = null;
        try {
            long now = System.currentTimeMillis();
            long from = call.getData().optLong("from", now);
            long to = call.getData().optLong("to", from + 30L * 24L * 60L * 60L * 1000L);
            if (to <= from) {
                call.reject("The calendar date range is invalid.");
                return;
            }

            Uri uri = CalendarContract.Instances.CONTENT_URI.buildUpon()
                .appendPath(Long.toString(from))
                .appendPath(Long.toString(to))
                .build();
            String[] projection = new String[] {
                CalendarContract.Instances.TITLE,
                CalendarContract.Instances.BEGIN,
                CalendarContract.Instances.END,
                CalendarContract.Instances.EVENT_LOCATION,
                CalendarContract.Instances.CALENDAR_DISPLAY_NAME
            };

            cursor = getContext().getContentResolver().query(
                uri,
                projection,
                null,
                null,
                CalendarContract.Instances.BEGIN + " ASC"
            );

            JSArray events = new JSArray();
            if (cursor != null) {
                int titleCol = cursor.getColumnIndex(CalendarContract.Instances.TITLE);
                int beginCol = cursor.getColumnIndex(CalendarContract.Instances.BEGIN);
                int endCol = cursor.getColumnIndex(CalendarContract.Instances.END);
                int locationCol = cursor.getColumnIndex(CalendarContract.Instances.EVENT_LOCATION);
                int calendarCol = cursor.getColumnIndex(CalendarContract.Instances.CALENDAR_DISPLAY_NAME);

                while (cursor.moveToNext()) {
                    JSObject event = new JSObject();
                    event.put("title", titleCol >= 0 ? cursor.getString(titleCol) : "Calendar event");
                    event.put("begin", beginCol >= 0 ? cursor.getLong(beginCol) : 0L);
                    event.put("end", endCol >= 0 ? cursor.getLong(endCol) : 0L);
                    event.put("location", locationCol >= 0 ? cursor.getString(locationCol) : "");
                    event.put("calendar", calendarCol >= 0 ? cursor.getString(calendarCol) : "Device calendar");
                    events.put(event);
                }
            }

            JSObject result = new JSObject();
            result.put("events", events);
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Unable to read device calendar events: " + ex.getMessage());
        } finally {
            if (cursor != null) cursor.close();
        }
    }
}
