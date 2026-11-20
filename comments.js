/* Simple public comments for Montana 2028 policy pages. */
(function () {
  'use strict';

  var root = document.getElementById('policy-comments');
  if (!root || typeof firebase === 'undefined') return;

  var firebaseConfig = {
    apiKey: 'AIzaSyDvCGA1ujiDw6HiSBeTe8chNPzgah3LcQ8',
    authDomain: 'blabbertree-app.firebaseapp.com',
    projectId: 'blabbertree-app',
    storageBucket: 'blabbertree-app.firebasestorage.app',
    messagingSenderId: '955452596015',
    appId: '1:955452596015:web:cb21be43abff8c7a82cbda'
  };

  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

  var db = firebase.firestore();
  var docKey = root.getAttribute('data-doc');
  var storageKey = docKey.replace(/^montana2028_/, 'm28policy_');
  var title = root.getAttribute('data-title') || 'this policy';
  var states = [
    'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado',
    'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia',
    'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky',
    'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota',
    'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire',
    'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota',
    'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island',
    'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont',
    'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'
  ];

  function escapeHtml(value) {
    var node = document.createElement('div');
    node.textContent = value == null ? '' : String(value);
    return node.innerHTML;
  }

  function stateOptions() {
    return states.map(function (state) {
      return '<option value="' + escapeHtml(state) + '">' + escapeHtml(state) + '</option>';
    }).join('');
  }

  root.innerHTML =
    '<h2>Comments</h2>' +
    '<p class="policy-comments-intro">What do you think about ' + escapeHtml(title) + '?</p>' +
    '<form class="policy-comment-form">' +
      '<label for="comment-name">Name <span class="optional">(optional)</span></label>' +
      '<input id="comment-name" name="name" type="text" maxlength="80" autocomplete="name">' +
      '<label for="comment-state">What state do you live in?</label>' +
      '<select id="comment-state" name="state" required>' +
        '<option value="">Select your state</option>' + stateOptions() +
      '</select>' +
      '<label for="comment-text">Comment</label>' +
      '<textarea id="comment-text" name="comment" maxlength="5000"></textarea>' +
      '<button type="submit">Post comment</button>' +
      '<p class="policy-comment-status" role="status" aria-live="polite"></p>' +
    '</form>' +
    '<div class="policy-comment-summary" aria-live="polite"></div>' +
    '<div class="policy-comment-list"></div>';

  var form = root.querySelector('.policy-comment-form');
  var status = root.querySelector('.policy-comment-status');
  var summary = root.querySelector('.policy-comment-summary');
  var list = root.querySelector('.policy-comment-list');
  var button = form.querySelector('button');

  function timestamp(comment) {
    if (!comment.createdAt || typeof comment.createdAt.toMillis !== 'function') {
      return Number.MAX_SAFE_INTEGER;
    }
    return comment.createdAt.toMillis();
  }

  function displayDate(comment) {
    if (!comment.createdAt || typeof comment.createdAt.toDate !== 'function') return 'Just now';
    return comment.createdAt.toDate().toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
    });
  }

  function render(snapshot) {
    var comments = [];
    snapshot.forEach(function (doc) {
      var comment = doc.data();
      comment.id = doc.id;
      comments.push(comment);
    });
    comments.sort(function (a, b) { return timestamp(b) - timestamp(a); });

    summary.textContent = comments.length === 1 ? '1 comment' : comments.length + ' comments';
    if (!comments.length) {
      list.innerHTML = '<p class="policy-comment-empty">No comments yet. Be the first.</p>';
      return;
    }

    list.innerHTML = comments.map(function (comment) {
      var body = comment.text
        ? '<p>' + escapeHtml(comment.text).replace(/\n/g, '<br>') + '</p>'
        : '';
      return '<article class="policy-comment">' +
        '<div class="policy-comment-meta"><strong>' + escapeHtml(comment.name) + '</strong>' +
        '<span>' + escapeHtml(comment.state) + '</span>' +
        '<time>' + escapeHtml(displayDate(comment)) + '</time></div>' + body +
      '</article>';
    }).join('');
  }

  db.collection('blabs').where('docKey', '==', storageKey)
    .onSnapshot(render, function () {
      summary.textContent = '';
      list.innerHTML = '<p class="policy-comment-error">Comments could not be loaded. Please try again.</p>';
    });

  form.addEventListener('submit', function (event) {
    event.preventDefault();

    var name = form.elements.name.value.trim() || 'Anonymous';
    var state = form.elements.state.value;
    var text = form.elements.comment.value.trim();
    if (!state) {
      status.textContent = 'Please select your state.';
      return;
    }

    button.disabled = true;
    status.textContent = 'Posting...';

    var signIn = firebase.auth().currentUser
      ? Promise.resolve({ user: firebase.auth().currentUser })
      : firebase.auth().signInAnonymously();

    signIn.then(function (result) {
      return db.collection('blabs').add({
        docKey: storageKey,
        name: name,
        state: state,
        stance: state,
        text: text,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        createdByUid: result.user.uid
      });
    }).then(function () {
      form.elements.comment.value = '';
      status.textContent = 'Your comment is public.';
    }).catch(function () {
      status.textContent = 'Your comment could not be posted. Please try again.';
    }).finally(function () {
      button.disabled = false;
    });
  });
}());
